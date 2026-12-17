# Forgot password

A person who forgot their password taps `Esqueci minha senha` under the password field of `/login`, types their e-mail at `/forgot-password` and gets a link by e-mail that opens `/reset-password/<token>`. There they type a new password twice and `Salvar` saves it without signing in: `/login?reset=done` opens with `Senha nova salva`, and only the new password signs in. The answer to the request is the same whether the e-mail has an account or not, and a used, expired or unknown link shows `Este link venceu` when saving.

## Sub-features

- `forgot-link` puts `Esqueci minha senha` under the `Senha` field of `/login`, opening `/forgot-password`.
- `forgot-request` sends the link: `Confira seu e-mail` and `Se houver uma conta com <e-mail>, o link chega em alguns minutos.` for any e-mail, and an e-mail in Mailpit only for an account.
- `forgot-rate-limit` refuses a fourth request within an hour from one IP with `Muitos pedidos seguidos. Espere 1 hora e tente de novo.`, keeping the typed e-mail.
- `reset-save` asks `Senha nova` and `Confirmar senha`, shows `As senhas são iguais` when they match, `As senhas não são iguais.` on `Salvar` when they differ, the policy phrase for a weak password, and on success opens `/login?reset=done` with `Senha nova salva`.
- `reset-signed-in` signs this browser out before opening `/login`, since saving deletes every session of the account.
- `reset-expired` shows `Este link venceu` with `Pedir outro link` when the API answers `INVALID_TOKEN`, as it does for a link already used.

## How to get to it (user POV)

- `/login` signed out, `Esqueci minha senha`.
- `/forgot-password` opened directly, signed in or not.
- The link in the e-mail `BluPrint` sends, read in Mailpit at `http://localhost:8025`.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`, and Mailpit answers on `http://localhost:8025` (`docker compose up -d --wait`).
- Run with `--as none`; the journey starts signed out and changes Ana's password, which the next device run's reseed restores.

- **Full journey.** `bun .claude/skills/verify/scripts/drive.ts .claude/skills/verify/journeys/forgot-password.ts --as none` proves every sub-feature on both devices, in this order: `/login` with the link, `/forgot-password`, the same answer for an e-mail with no account and for Ana, Ana's e-mail in Mailpit (`/view/<id>.html`) and nothing for the other, the new password form with different passwords, a guessable one (`bluprint123`) and matching ones, `Senha nova salva`, the old password refused and the new one landing on `/projects`, a second link saved while signed in landing on `/login?reset=done` with `/api/auth/get-session` answering `null`, the first link again showing `Este link venceu`, and the fourth request answering the rate-limit phrase.
- **Read a link.** `GET http://localhost:8025/api/v1/search?query=to:"<e-mail>"` lists the messages; `GET /api/v1/message/<ID>` has the link in `Text`, starting with the instance's web URL and `/reset-password/`.

## Gotchas

- Every checkout shares one Mailpit inbox and the seeded addresses: take only a message that arrived after the request and whose link starts with this instance's web URL. The journey deletes the messages it read.
- The request allows 3 per hour per client IP. `drive.ts` gives every device run its own IP, so each run starts with the full budget; the full journey spends all 3 and the fourth is the refusal it proves.
- The verify instance keeps the HIBP breach check off, so `Essa senha já apareceu em vazamentos de outros sites. Escolha outra.` never shows here; the web route test owns that phrase.
