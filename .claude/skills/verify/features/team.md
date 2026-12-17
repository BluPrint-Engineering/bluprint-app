# Project team

The project home shows, beside the status, up to three faces (initials), a `+N` circle for the rest and the word `Equipe`; a tap opens `/projects/<id>/team`. That screen has the back link `Início da obra`, the title `Equipe`, the project's name, a name search and a `Todos`/`Gerente`/`Assistente` filter with counts, and the section `Na obra` listing managers, then assistants, then the organization's admins as `Admin · todas as obras`, with `Você` on the viewer's row. The admin changes a manager's or assistant's role and removes anyone but an admin; the project's manager removes only assistants; an assistant only reads; a delivered project is read-only. The admin and the project's manager also get `Adicionar pessoas` (in the header on a computer, in a bar at the foot of the phone screen), a form that puts people already in the organization on one or more projects in progress.

## Sub-features

- `team-faces` shows, on the project home only, the link `Equipe: N pessoas` with three faces in the order managers, assistants, admins, a `+N` that counts the admins too, and `Equipe`. No faces while the team loads or when its read fails (the web route tests cover that); none on `Configuração da obra`.
- `team-list` shows the header, `Na obra` with its count and one row per person: initials, name and role, `Você` on the viewer's row, the admins last.
- `team-help` opens, from `Ajuda: Na obra`, `Só o admin e o gerente da obra mudam a equipe. O admin da construtora vê todas as obras.`.
- `team-search` keeps the names holding the text, ignoring accents and case, and reads `Ninguém com esse nome.` when none does; `Limpar busca` brings everyone back. The filter counts stay the whole team's.
- `team-filter` keeps one role under `Gerente` or `Assistente` (the admins only under `Todos`) and reads `Ninguém com esse papel.` when that role has nobody.
- `team-change-role` gives the admin `Ações de <nome>` on each manager and assistant, with `Gerente` and `Assistente` (the current one checked) and `Remover da obra`; a new role saves at once and toasts `<primeiro nome> agora é <Papel> nesta obra`.
- `team-remove` takes the row off at once and toasts `<primeiro nome> saiu da obra` with `Desfazer`, which puts the person back with the role they had. The project's manager has the menu only on assistants, holding only `Remover da obra`.
- `team-readonly` gives an assistant no menu, nobody a menu on an admin's row, and nobody a menu on a delivered project.
- `add-people-open` opens `Adicionar pessoas` with the field `Pessoas` focused, the Equipe's project first and marked in `Obras`, and `Adicionar pessoas` disabled until someone is chosen. The admin sees every project in progress; the manager only those they manage.
- `add-people-search` searches the organization from the second letter: initials, name and default role per person; `Já na obra` dims whoever is on every marked project, `Admin` dims an admin, the viewer is never offered, and `Ninguém com esse nome` reads `A busca só mostra quem é da construtora.`.
- `add-people-chosen` lists each chosen person with their role and `Tirar <nome>`; the admin's `Papel de <nome>: <Papel>` opens `Gerente` and `Assistente` in the row; the manager's people enter as `Assistente`, with nothing to switch. The 31st person is refused with `Envie até 30 pessoas por vez.`.
- `add-people-send` refuses with `Marque ao menos uma obra.` when nothing is marked, shows `Adicionando…` with the form locked while it sends, then closes, toasts `N pessoas adicionadas` and reloads the Equipe. A network failure keeps the form with `Não foi possível adicionar`, `Confira sua conexão e tente de novo.` and `Tentar de novo`; each refusal code has its own phrase and no `Tentar de novo` (the web route tests cover those).
- `add-people-restore` reopens the form with the same people, roles and projects after a session that ended on `Adicionar N pessoas` and a new sign-in; `Cancelar` forgets it.
- `team-failures` puts the list back and toasts `Esta obra já foi entregue.` (the screen turns read-only), `Você não pode mais mudar esta equipe.`, `A equipe mudou. Confira a lista.` (the team is read again) or `Não foi possível salvar. Confira sua conexão e tente de novo.`; a project gone shows `Obra não encontrada`. Only the delivered refusal is reachable live; the web route tests cover the rest.

## How to get to it (user POV)

- Open a project from `/projects` and tap the `Equipe` faces beside the status.
- Open `/projects/<id>/team` directly.
- From the Equipe, tap `Adicionar pessoas`.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`.
- `Residencial Jardins` has Carla Mendes (manager), Diego Almeida, Elisa Rocha and Helena Martins (assistants), and the admins Ana Ribeiro, Bruno Costa and Marina Teixeira: 7 people, faces `CM`, `DA`, `ER` and `+4`. The delivered `Residencial Vila Nova` has Carla and Heitor Barros.
- Run `.claude/skills/verify/journeys/team.ts` with `--as admin`, `--as manager` (Carla) and `--as assistant` (Elisa), each on `--device both`.

- **Faces.** `page.getByRole("link", { name: "Equipe: 7 pessoas" })` reads `CMDAER+4Equipe`; a click lands on `/projects/<uuid>/team`.
- **List.** `page.getByRole("region", { name: "Na obra" }).getByRole("listitem")` reads Carla, Diego, Elisa, Helena, then Ana, Bruno and Marina with `Admin · todas as obras`; the radios `Todos, 7`, `Gerente, 1` and `Assistente, 3`.
- **Search and filter.** `getByRole("textbox", { name: "Buscar por nome" })` with `mar` keeps Helena Martins and Marina Teixeira, `MÁRINA` keeps Marina, `zé` shows `Ninguém com esse nome.`; the radio `Gerente, 1` keeps Carla.
- **Database.** `SELECT u.name, pm.role FROM project_member pm JOIN "user" u ON u.id = pm.user_id WHERE pm.project_id = $1` holds each member's role; the admins have no row.
- **Admin.** `Ações de Elisa Rocha` shows `Assistente` checked; `Gerente` toasts `Elisa agora é Gerente nesta obra` and her row turns `manager`. `Ações de Diego Almeida` → `Remover da obra` deletes his row; `Desfazer` brings it back as `assistant`.
- **Manager.** Three menus, on the assistants; `Ações de Helena Martins` holds only `Remover da obra`; removing and `Desfazer` as above.
- **Assistant.** No `Ações de` button; `Você` on Elisa's row.
- **Delivered refusal (admin and manager).** `page.request.post("/api/projects/<id>/delivery")` while the screen is open, then `Remover da obra` on Helena: `Esta obra já foi entregue.`, Helena stays and every menu goes.
- **Delivered project.** `Residencial Vila Nova` from `?status=delivered&q=Vila Nova`, its faces, then no menu.
- **Adicionar pessoas.** Run `.claude/skills/verify/journeys/add-people.ts` with `--as admin`, `--as manager` and `--as assistant`, each on `--device both`. The form is `page.getByRole("dialog", { name: "Adicionar pessoas" })`, its field `getByRole("combobox", { name: "Pessoas" })`, each result `getByRole("option", { name: /^Fábio Lima/ })` and each project `getByRole("checkbox", { name: "Galpão Logístico Sul" })`. The admin sees 14 projects with `Residencial Jardins` first; `eli` dims Elisa as `Já na obra`, `bru` dims Bruno Costa as `Admin`, `zz` finds nobody. Fábio Lima and Gabriela Souza (switched to `Gerente`) go to `Residencial Jardins` and `Galpão Logístico Sul`; the database query above then holds both on each. `page.route("**/api/organization/team-additions")` holds the POST for `Adicionando…` and `route.abort("failed")` gives the network failure. The manager (Carla) sees `Residencial Jardins` and `Edifício Aurora` only.

## Gotchas

- Each row's text runs the initials into the name (`CMCarla MendesGerente`): match the name with a regex or `filter({ hasText })`.
- A dropdown menu hides the rest of the page from the accessibility tree while it closes: wait on the row's new text before counting rows.
- The toasts stack at the bottom on the phone and can cover the last row: reload before a step that needs that row.
- The admin's 14 projects make the form scroll: on a computer the whole dialog scrolls with its buttons, on a phone only the drawer's body does while its buttons stay at the foot.
- A dimmed result has `aria-disabled`, so Playwright's `click()` waits for it forever: use `click({ force: true })` to show a tap does nothing.
