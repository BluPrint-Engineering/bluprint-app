# Account menu and sign out

The header of every signed-in screen has an account button named after the user. It opens a menu with the user's e-mail, `Meu perfil` (the page where the person changes their own photo and name, at `/profile`, opens `Trocar senha` at `/profile/password` and deletes their own account), a light/dark theme choice and `Sair`, which ends the session and returns to `/login`.

## Sub-features

- `account-menu-open` opens the menu, showing the signed-in e-mail.
- `account-theme` switches between `Tema claro` and `Tema escuro`.
- `account-photo` puts, adjusts, replaces and removes the profile photo above the form in `Meu perfil`: the circle opens the device's picker, `Ajustar foto` crops it, and the one `Salvar` uploads it with the name. The saved photo shows in the circle and on the account button.
- `account-profile` opens `Meu perfil`: the name and the locked e-mail, `Salvar` on only after a real change, `Perfil salvo.` and the new name on the account button at once, and `Sair sem salvar?` when leaving with an unsaved change. `Trocar senha` opens `/profile/password`, where the current password and the new password twice change the password and revoke other sessions.
- `account-delete` is `Excluir minha conta`, the row under `Trocar senha` on `Meu perfil`: `Excluir sua conta?` with `Sua senha`, `Excluir conta` off until a password is typed, `Senha incorreta.` on a wrong one, and `/login` once the account is gone. The only admin of a company gets `Você é o único admin` instead, whose `Ir para Pessoas` opens `/people`.
- `account-sign-out` ends the session server-side and lands on `/login`.

## How to get to it (user POV)

- On any signed-in screen, the account button in the header, named `Conta de <name>`.
- On `/login`, the theme alone is switched by a button named `Usar tema escuro` or `Usar tema claro`.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`.
- Run with `--as manager` (Carla Mendes) to match `apps/e2e/tests/sign-out.spec.ts`, or `--as admin` with `Ana Ribeiro`.

- **Open.** `page.getByRole("button", { name: \`Conta de ${accounts.MANAGER_NAME}\` }).click()`. `page.getByRole("menu")` contains `accounts.MANAGER_EMAIL`.
- **Theme.** `page.getByRole("radio", { name: "Tema escuro" }).click()`, in the menu's `radiogroup` named `Tema`. The page switches to the dark palette; `shot` before and after.
- **Meu perfil.** `page.getByRole("menuitem", { name: "Meu perfil" }).click()`; fill `page.getByRole("textbox", { name: "Nome" })`, click `Salvar`. `drive.ts` signs in only with seed accounts, so this renames the seed's account: make it the journey's last step, because the next device run reseeds and restores the name.
- **Profile photo.** In `Meu perfil`, attach `apps/e2e/fixtures/shower-photo.jpg` to `page.getByTestId("profile-photo-input")`; `Ajustar foto` opens (a bottom sheet on the phone, a dialog on a computer). Drag the photo, press `Usar foto`, then `Salvar`. With a photo, the circle is named `Foto de perfil: trocar ou remover` and opens `Trocar foto` and `Remover foto`; without one, `Adicionar foto`. The stored photo is a 512×512 JPEG at the circle image's `src`, as `apps/e2e/tests/profile-photo.spec.ts` checks. `drive.ts` signs in with seed accounts, so remove the photo and press `Salvar` again before the journey ends.
- **Change password.** From `Meu perfil`, click `Trocar senha`. Capture the blank fields and validation states on both devices. Submitting `Salvar senha` changes the seed account's password and signs its other sessions out: make it the journey's last step, because the next device run reseeds and restores the password. In `apps/e2e`, where tests share the seed accounts' sessions, a password change uses a disposable account from `createAccount()` in `apps/e2e/accounts.ts`; `apps/e2e/tests/change-password.spec.ts` checks the new password and the other session.
- **Excluir minha conta.** On `/profile`, `page.getByRole("button", { name: "Excluir minha conta" }).click()`; the warning is `page.getByRole("alertdialog")`. `--as admin` (Ana, one of three Horizonte admins) gets `Excluir sua conta?` naming the company; `--as admin-no-units` (Igor, the only Vértice admin) gets `Você é o único admin`. Wait for the `/api/organization/people` response before the click: until the list arrives, the page opens `Excluir sua conta?` and leaves the only-admin case to the API's `409`. Filling `Sua senha` with the seed password and clicking `Excluir conta` deletes a seed account: make it the journey's last step, because the next device run reseeds.
- **Sign out.** `page.getByRole("menuitem", { name: "Sair" }).click()`. The URL becomes `/login` and `page.getByLabel("E-mail")` is visible.
- **Proof.** `await (await page.request.get("/api/auth/get-session")).json()` is `null`.

## Gotchas

- A manager sees no `Gerente:` filter in the toolbar; that is the role, not a missing feature.
- The palette fades between themes: a `shot` taken right after the click shows washed-out colours. Wait about a second (`await page.waitForTimeout(1000)`) before capturing a theme change.
- The theme is kept in the browser, so it does not carry across `drive.ts` runs, each of which starts with a fresh context.
