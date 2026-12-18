# BluPrint verification map

The maintained source for verifying BluPrint's user-facing behaviour. Read this index before driving the app, then use the matching feature file as the recipe. A proof that drives one convenient entry point is incomplete when the file lists others.

## Baseline preconditions

- An instance started by this run with `bun .claude/skills/verify/scripts/instance.ts up`, and `instance.ts doctor` printing no `FAIL`.
- The seed from `apps/api/src/db/seed/fixture.ts`, freshly applied by `drive.ts` before every device run. Construtora Horizonte has 14 projects in progress and 3 delivered, five of them with structure (see [Project structure](./structure.md)); Ana Ribeiro (`ana@horizonte.test`, admin) sees all of them, Carla Mendes (`carla@horizonte.test`, manager) only those she belongs to; Elisa Rocha (`elisa@horizonte.test`, assistant) is on `Residencial Jardins` and `Edifício Aurora`. Every seeded password is `canteiro-de-obras-azul`.
- Never drive an instance this run did not start.

## Driving conventions

- Drive through `drive.ts` journeys; the feature files give each step as Playwright calls on the journey's `page`.
- Select by ARIA role and accessible name, or by label. Interface text is pt-BR; keep it verbatim, accents included.
- Wait on web-first assertions (`await expect(locator).toBeVisible()`), never a fixed sleep.
- Run every interface journey on `--device both`. The phone and desktop layouts differ: a feature file says where.
- A mutation that changes seeded data (a new account, a sign-out, a delivered project) needs no restore: the next device run starts from the seed again.

## Proof and skip reporting

- Capture the action and the resulting state with `shot`, not only the final screen.
- Prove side effects with `query` or `/api/auth/get-session`, alongside the screen.
- Record the feature file and sub-feature IDs proved with the evidence dir.
- Report an entry point you could not reach with the attempted step and the unmet precondition. Do not report it verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behaviour, then exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with drive.ts`, `Gotchas`.

## Features

- [Sign in](./sign-in.md): the login screen with its `Esqueci minha senha` link and `Senha nova salva` notice, wrong-password and rate-limit errors, the redirect back to a protected page, a session that survives reload, a login layout that stays put when the theme changes, and a save that met an expired session coming back by the entry that sent it.
- [Forgot password](./forgot-password.md): the `Esqueci minha senha` link on `/login`, the request screen with the same answer for any e-mail and its rate limit, the e-mailed link read in Mailpit, the new password form with its phrases, `Senha nova salva` on `/login`, the sign-out of a browser that had a session, and the expired link page.
- [Invitation link](./invite-link.md): the public `/invite/<token>` page from the invitation e-mail, its band with the inviter, organization, role and projects, signing up or signing in with the e-mail locked, `Aceitar e entrar` and `Recusar` with the notice on `/projects`, a session that ended before the answer, another e-mail's `Sair`, another organization's member, and the expired, used, cancelled and failed-to-load pages.
- [Account menu and sign out](./account-menu.md): the header account menu, `Meu perfil` (the photo and the name at `/profile`, `Salvar`, `Perfil salvo.` and `Sair sem salvar?`, `Trocar senha` at `/profile/password`, and `Excluir minha conta` with its password warning and the only admin's warning), theme choice, signing out.
- [Project list](./project-list.md): the Obras screen, phone infinite scroll versus desktop pagination, the admin's free units link to Unidades and `Nova obra` entry.
- [Project home and not found](./project-home.md): a card opens the project's home (name, status, role, blank state), and the not-found pages for unknown addresses and projects the user cannot see.
- [Project configuration, rename, reservation and delivery](./project-configuration.md): the configuration page (`Dados da obra`, `Status da obra`, `Estrutura`, `Tipologias`, `Empresas da obra`, side navigation), renaming in place, why an assistant or a delivered project cannot rename, the units row, the admin's `Alterar reserva` dialog and delivering the project through its confirmation dialog.
- [Project team](./team.md): the faces beside the status on the project home, the Equipe screen with `Na obra`, its name search and role filter, the admin changing a role and removing someone with `Desfazer`, the manager removing assistants, the assistant reading only, the read-only delivered project and the delivered refusal, `Adicionar pessoas` with its search, roles, projects, e-mail invites, failures and the form restored after a new sign-in, and the pending invites in `Convites` with `Reenviar` and `Cancelar convite`.
- [Project contractors](./contractors.md): the `Empresas da obra` card in the configuration, the contractors screen with its `Ativas` and `Desativadas` lists, `Nova empresa` and `Editar empresa` with the name errors in the field, deactivating through a confirmation, reactivating at once, and the read-only view of a delivered project.
- [New project](./new-project.md): the Nova obra page, its free-units help, validation, creation and the page without free units.
- [Project structure](./structure.md): a project's home with its towers or façade, the `Montar estrutura` wizard (steps, tipologias and where they apply, preview, validation, reservation, creation), adding floors to a tower with the same wizard (`?tower`), adding towers, units and common areas in place and renaming them, the tower façade, the floor lists with each unit's typology, the unit page with its typology and rooms, adding, renaming, moving and removing locations with `Desfazer`, adding, renaming and taking out rooms, duplicating a tower, floor or unit with its rooms and changes, changing the typology and returning to it, the common area's rooms, each location's disciplines, creating a new one and applying them in batch, the configuration's `Estrutura` summary and `Tipologias` editing, and where the seed holds each edge case.
- [People](./people.md): the admin's Pessoas screens from the project list, the list with search across people and pending invites, invite actions and the three entries to Adicionar pessoas, a person's page with the default role, each project's role and `Desfazer`, making an admin and removing from the organization behind confirmations, the failures that put a control back, and why anyone else is sent back to `/projects`.
- [Units](./units.md): the admin's Unidades screen from the free units link, every project in progress with its reservation side by side, live figures, one save for all changes, and why anyone else is sent back to `/projects`.
- [Project filters, search and sort](./project-filters.md): status, manager, name search and sort, from the desktop toolbar and the phone sheet, with the phone search field staying at the top after the header scrolls away.
- [Location plan](./location-plan.md): the `Planta` and `Local` tabs of a unit, floor and common area, one chip per current plan with its pending pins, the dashed chip that opens Subir planta with its discipline, the plan with zoom edge to edge on a phone and beside a 440 px column on a computer, its pins drawn on it and listed with `Pendentes` or `Todos`, the plan menu on its pill (new revision, rename, delete with its pin count), the empty states, and no upload entry in a delivered project.
- [Upload plan](./upload-plan.md): Subir planta, its file choice with the 50 MB cap and the accepted types, a PDF's pages with their bookmark titles, the chosen page drawn as a 4096 px preview with zoom, an image straight to the preview, cropping the preview, the errors that keep the current file, the old iPhone's images-only choice, and the PDF reader loading only there with nothing sent.
