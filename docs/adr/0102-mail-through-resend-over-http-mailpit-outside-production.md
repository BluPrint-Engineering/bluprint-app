# Mail goes out through Resend over HTTP, Mailpit outside production, from the `mail` subdomain

The invitation and the new-password link are the first emails the product sends. Every send goes through one piece, `apps/api/src/mail/`: `MailService.send({ to, subject, html, text, idempotencyKey, template })` returns `{ messageId }` or throws `MailSendError` with a `reason` of `not_configured`, `rejected` or `unavailable`. `MAIL_TRANSPORT` picks how it leaves:

- **`resend`**, the default when `NODE_ENV=production`: `POST {RESEND_API_URL}/emails` with `fetch`, no SDK. The request carries `Authorization: Bearer`, an `Idempotency-Key` and a `User-Agent`, which Resend requires. `RESEND_API_URL` must use https, or http on this machine, and the request follows no redirect, so the key reaches only that address.
- **`mailpit`**, the default anywhere else: `POST {MAILPIT_URL}/api/v1/send` to a Mailpit server that keeps every message in a local inbox and delivers nothing.
- **`memory`**, set by the API's test setup: the messages stay in `MemoryMailTransport.sent`, which tests read with `app.get(MemoryMailTransport)`.

Every message comes from one sender, `MAIL_FROM`, by default `BluPrint <convites@mail.bluprint.app.br>`. Resend verifies only the `mail` subdomain, so its SPF, DKIM and DMARC records sit under `mail.bluprint.app.br` and the root domain stays free for any other mail service.

The caller builds the idempotency key, up to 256 characters, because only it knows what counts as the same message. The piece never retries: `unavailable` means the message may or may not have left, and the caller decides what to do. Resend keeps a key for 24 hours: a repeat with the same key and the same message gets the first answer and sends nothing new, and the same key with a different message is refused with 409 `invalid_idempotent_request`, read as `rejected`. Mailpit only stores the key as the `X-Idempotency-Key` header and deduplicates nothing. Each send is logged with its `template`, `messageId` and key, never the recipient, the body or a link.

Without `RESEND_API_KEY` the API boots and each send fails with `not_configured`, without a request, so production keeps running until the key exists. `APP_URL`, the public address the email links point to, falls back to `CORS_ORIGIN`. The email logos are PNG copies of the lockup SVGs in `apps/web/public/brand/`, linked from the email rather than attached, because Gmail and Outlook do not show SVG.

## Consequences

- **A failed send is visible to the caller, not hidden by retries.** A rejected or unavailable invitation is stored as not sent, and the person retries from the screen. A slow answer, over 10 seconds, counts as not sent even if Resend delivers it later.
- **Only Resend deduplicates, for 24 hours.** A repeat with the same key and message sends nothing new. A new message under an old key (a resend with a new link) fails as `rejected`, so each new message carries a new key. Development and tests keep every send, repeats included.
- **Mailpit is not Resend.** Tests and development prove the request we build and how we read answers; Resend's own checks (a verified domain, the `User-Agent`, quotas) are only proved against the real service.
- **The free Resend plan sends 100 emails a day and 3,000 a month.** A bigger batch of invitations needs a paid plan.
- **The logos have a fixed size.** They are 2x the size the email draws them (87 by 24 points); a template that draws them larger needs a new export.

## Considered Options

- **The Resend SDK**: a dependency for one request, and its errors arrive already shaped, hiding the status this piece maps to a reason.
- **SMTP through Resend or another provider**: one more library and a connection per send, and a failure comes back as an SMTP reply code instead of a status and an error name to map to a reason.
- **Amazon SES**: the cheapest per message, but production access needs a manual review, and the account and DNS setup is heavier for two emails.
- **Sending from the root domain**: one domain fewer to verify, but the root's SPF and DMARC would then belong to the transactional provider.
- **Mailpit in tests too**: every API test would need the container, while the memory transport lets tests read the message without a network.
