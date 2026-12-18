# Deleting an account deletes the row and keeps the content without an author

`POST /api/me/deletion` deletes the `user` row at once, after the password is confirmed. The foreign keys do the rest: sessions, accounts, memberships, project memberships, recent use and tutorial progress cascade away, and every authorship column (`pin.createdBy`, `pin_event.authorId`, `plan.uploadedBy` and the others) is set to null, so pins, comments, plans and reports stay with no author. The screens show "Ex-integrante" where the author is null. The invitations the person sent and that were still pending go with the row, and their links answer as expired. The only admin of an organization is refused with `409 ONLY_ADMIN`: the organization must never be left without an admin, and the way out is making someone else admin first (RF-117). The refusal runs inside the transaction, after locking every admin row of the organization in `member.id` order, the order `lockInOrganization` uses, so two admins deleting at once queue up and the second one is refused.

Requirements: RF-148, RF-505, RNF-14

## Consequences

- The deletion is not reversible. There is no grace period; the person who wants the account back is invited again and gets a new, empty account with another id.
- The same e-mail is free at once, because the row that held it is gone.
- A second device keeps its session cookie cache for up to 5 minutes ([0077](0077-sessions-end-after-8-hours-without-use.md)). It reaches no project in that time, because the membership is already gone and the project answers `404`.
- The wrong-password counter lives in memory, per account, like Better Auth's own limiter: it resets when the API restarts and is not shared between instances.
- The deletion also removes the person's profile photo and upload place from storage ([0104](0104-the-profile-photo-lives-on-the-account-outside-stored-file.md)), inside the transaction and before the row. If storage fails, the deletion answers `500` and nothing changes, so the person tries again.

## Considered Options

- **Keep the row and blank its data** (an anonymous user): lost. It keeps an account that nobody can sign in to and needs every query that lists people to filter it out, and the e-mail would stay taken or need rewriting.
- **Keep the invitations the person sent, signed by the organization**: lost. An invitation names who sent it, and re-signing it would invent an author the recipient never saw. Sending it again is cheap, so the link expires instead.
