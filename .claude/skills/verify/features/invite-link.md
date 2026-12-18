# Invitation link

A person invited by e-mail opens `/invite/<token>`, a public page that reads the invitation by posting the token, never by putting it in an API address. A band shows who invited them, the organization, the role and the projects (`Todas as obras` for an admin invitation). Someone without an account creates one with the invited e-mail locked and lands on `/projects` with `Você entrou na <organização>`; someone with an account signs in with the e-mail locked and then chooses `Aceitar e entrar` or `Recusar`. A link that can no longer be used says why, and a session of another e-mail or of another organization's member is not offered the answer.

## Sub-features

- `invite-band` shows the inviter's name (or `Você recebeu um convite para a ` when the sender is gone), the organization, the role and each project once, or `Todas as obras` for an admin invitation.
- `invite-sign-up` (C2 to C5, C13) asks `Nome completo`, `Senha` and `Confirmar senha` with the e-mail locked, shows `Informe o seu nome completo.`, `A senha precisa de pelo menos 8 caracteres.`, `As senhas não são iguais.` and `Aceite os termos para continuar.` on `Criar conta e entrar`, `As senhas são iguais` when they match, opens `Termos de uso` and `Política de privacidade` in dialogs that keep the typed fields, keeps them after `Não foi possível criar a conta`, disables the button as `Criando conta…`, and lands on `/projects` with the notice and the invited projects. The new account's e-mail is verified.
- `invite-sign-in` (C6) is the ordinary sign-in with the e-mail locked and no `Sem conta?` footer; a wrong password shows `E-mail ou senha incorretos.`.
- `invite-accept` (C7, C13) and `invite-decline` answer the invitation: accepting lands on `/projects` with `Você entrou na <organização>`, declining lands there with no notice. A failed answer shows `Não foi possível responder ao convite.` over `Confira sua conexão e tente de novo.` and keeps both buttons. Both replace the link in the history, so Back never reopens it.
- `invite-session-ended` reads the link again when `Aceitar e entrar` or `Recusar` meets an ended session, which opens the sign-in with the e-mail locked instead of a dead end.
- `invite-other-email` shows `Este convite é para outro e-mail` with `Sair`, which ends that session, deletes its structure drafts and reopens the link signed out.
- `invite-other-organization` (C9) shows `Este convite não pode ser aceito` and `Sua conta já faz parte de outra construtora.` with only `Ir para minhas obras`, also when accepting answers `ALREADY_IN_ORGANIZATION`.
- `invite-closed` (C10 to C12) shows `Este convite venceu` with `Peça um novo a <nome>.` (or `a quem convidou você.` for a replaced or unknown link), `Este convite já foi usado` with `Entrar`, and `Este convite foi cancelado` for a declined or cancelled one. An invitation that closes while its page is open reads again on the answer instead of offering a stale one.
- `invite-load-failed` shows `Não foi possível abrir o convite.` with `Tentar de novo` when the read fails.

## How to get to it (user POV)

- The link in the invitation e-mail `BluPrint` sends, read in Mailpit at `http://localhost:8025`.
- `/invite/<anything>` opened directly, signed in or not: an unknown token reads as expired.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`, and Mailpit answers on `http://localhost:8025` (`docker compose up -d --wait`).
- Run with `--as none`; the journey invites through Ana's API session in a browser context of its own, and the page stays signed in as the account it signs up, which is the other-e-mail case for the next link.

- **Full journey.** `bun .claude/skills/verify/scripts/drive.ts .claude/skills/verify/journeys/invite-link.ts --as none` proves every sub-feature on both devices, in this order: a new address invited to `Residencial Jardins` and `Edifício Aurora` signs up from its Mailpit link through every local error, both dialogs and a failed send; Carla, taken out of the organization, opens her link under the new account's session, signs out, fails and then signs in, loses the session before `Aceitar e entrar` and signs in again, accepts and finds the link used; Elisa, taken out too, fails to decline once, declines, finds the link cancelled, and gets a second invitation cancelled while its page is open; the admin without units, in another organization, gets only `Ir para minhas obras`; and an admin invitation's replaced link fails to load once, reads as expired with no sender, and shows `Todas as obras` on its current link.
- **Invite.** `POST /api/invitations` with `{ invitations: [{ email, role }], projectIds }` from an admin session answers `results[0].invitationId` and `sent: true`; the link is in the message's `Text`, starting with the instance's web URL and `/invite/`.
- **Read a link.** `GET http://localhost:8025/api/v1/search?query=to:"<e-mail>"` lists the messages; `GET /api/v1/message/<ID>` has the link in `Text`.
- **Session proof.** After `Sair`, `/api/auth/get-session` answers `null`; after signing up, `query('SELECT u.email_verified FROM "user" u JOIN member m ON m.user_id = u.id WHERE u.email = $1', [email])` is `[{ email_verified: true }]`.

## Gotchas

- Every checkout shares one Mailpit inbox and the seeded addresses: take only a message that arrived after the invitation and whose link starts with this instance's web URL. The journey deletes the messages it read.
- A seeded member already belongs to Construtora Horizonte and reads `invite-other-organization`; remove them first with `DELETE /api/organization/people/<userId>`. The next device run's reseed puts them back.
- Sending an invitation again replaces its link at once, so the first link reads as expired with no sender even within its 7 days.
- `invite-session-ended` needs the session cookie and its cache cookie gone: `page.context().clearCookies()` does both, a revoked session alone is trusted by the API for up to 5 minutes (ADR 0077).
- The web route tests in `apps/web/src/routes/invite/$token/` own what the journey cannot provoke on a real server: `ALREADY_IN_ORGANIZATION` on accept, and `Peça um novo a <nome>.` on a link past its 7 days, since `query` is read-only and no route moves `expires_at`.
