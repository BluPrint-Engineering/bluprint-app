# People

From `Pessoas` in the title row of `/projects` the organization's admin opens `/people`: everyone in the organization by name, each with a photo, or initials without a photo, default role and projects (counted on the phone, named on the desktop), searched on the device. Pending invites are above the members and are searchable by e-mail. The viewer's own row says `Você` and opens nothing. A row opens `/people/<userId>`: the default role as a one-tap choice, each project with the person's role on it and a menu to change it or take them off it, and `Tornar admin` and `Remover da construtora`, each behind a confirmation. Managers and assistants never see the button or the screens: they go back to `/projects`.

## Sub-features

- `people-entry` shows the admin `Pessoas`, a link to `/people`, in the title row: before the free units and `Nova obra` on the desktop, right of the title on the phone. A manager or assistant does not see it.
- `people-list` shows `Na construtora` with the count, one row per person: `Gerente · 3 obras` on the phone, `Gerente · Edifício Aurora, Residencial Jardins, Residencial Vila Nova` on the desktop, `Assistente · sem obra`, `Todas as obras` with an `Admin` badge for another admin, and the viewer's row with `Você` and no link.
- `people-search` filters by name or e-mail on the device, ignoring accents and case (`FABIO` finds Fábio Lima), with `Ninguém com esse nome.` when nothing matches and `Limpar busca` to clear.
- `people-alone` shows `Só você por aqui` and `Adicione quem trabalha nas obras.` when the admin is the organization's only person and no invitation is pending, with `Adicionar pessoas` inside the empty state.
- `people-invitations` shows pending invites in `Convites` with its count before `Na construtora`. Each row has the e-mail, its marker, and the default role; desktop also shows the projects, `sem obra` or `Todas as obras`. `Reenviar` renews the expiry; `Cancelar convite` removes the row with `Desfazer` and no confirmation.
- `people-add` opens `Adicionar pessoas` in a bottom sheet on the phone and a dialog on desktop, with no projects marked. The list has a fixed action on the phone and a header action on desktop. `Pôr em outra obra` on the person page preselects the person and their default role. Each entry restores its own draft after a session expires.
- `people-person` shows the person's name and e-mail, `Papel padrão`, `Obras` with the role on each, `Papel · Entregue` and no menu on a delivered project, and the access buttons. Another admin's page shows `Todas as obras · Admin` and only `Remover da construtora`.
- `people-default-role` saves the tapped role at once with the toast `Papel padrão de <first name>: <Papel>`; the projects keep their roles.
- `people-project-role` changes the role from `Ações de <name> em <project>` with the toast `<first name> agora é <Papel> em <project>`. `Remover da obra` shows `<name> saiu de <project>` with `Desfazer`, which puts the person back with the role they had.
- `people-make-admin` asks `Tornar <name> admin?` with three points, then shows `<name> agora é admin`; the page loses the default role and `Tornar admin`, and the person's project memberships end.
- `people-remove` asks `Remover <name> da construtora?` (`Sai de N obras` or `Não está em nenhuma obra`, `Perde o acesso ao BluPrint`, `O que fez continua no histórico`), then goes back to `/people` without the person and shows `<name> saiu da construtora`.
- `people-errors` puts the control back with `Não foi possível salvar. Confira sua conexão e tente de novo.` on any failed write; a person who left sends the page back to the list with `Esta pessoa não está mais na construtora.`; `Esta obra já foi entregue.` and `Os dados mudaram. Confira a página.` reread the page; a 403 leaves Pessoas. The web route-tree tests cover the refusals the seed cannot reach.
- `people-admin-only` sends a manager or assistant who opens `/people` or `/people/<userId>` back to `/projects`, and the API answers them 403. The viewer's own `/people/<userId>` goes back to `/people`.

## How to get to it (user POV)

- As the admin, tap `Pessoas` on `/projects` (see [project-list.md](./project-list.md)), or open `/people`.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`.
- Run `.claude/skills/verify/journeys/people.ts` with `--as admin`, `--as manager` and `--as none`, each on `--device both`. The admin run invites an outside e-mail from the list, puts Gabriela on `Residencial Jardins`, changes Carla's roles, makes her admin and removes Gabriela, on each device from the seed. `--as none` signs in Karina of Alfa Construções, the only person in her organization, and invites from the empty state.

- **Entry.** On `/projects`, `page.getByRole("link", { name: "Pessoas" })` has `href="/people"`; clicking it lands on the list with 10 rows.
- **Invitations.** Open `Adicionar pessoas` from the list or the empty state. In the dialog's `Pessoas` combobox fill a fresh external e-mail, choose `Convidar <e-mail>` and submit without projects. `Convites` shows the new row and `Só você por aqui` is absent. Search by the e-mail, open `Ações do convite de <e-mail>`, cancel, and use `Desfazer`. The row returns. A `SELECT status FROM invitation WHERE email = $1` reads `cancelled` and then `pending`. The route tests cover `Vencido` and `Não enviado`.
- **Person addition.** Open Gabriela's page, select `Pôr em outra obra`, and confirm that her row and default role are preselected, with no checked projects. Mark a project, save, and read it back in the page's `Obras` list.
- **Search.** `fill` `FABIO` in `getByRole("textbox", { name: "Buscar por nome ou e-mail" })`: one row, Fábio Lima.
- **Person.** Carla Mendes's page: `Residencial Vila Nova` reads `Gerente · Entregue` with no button.
- **Default role failure.** `page.route` aborts the `PATCH` to `/api/organization/people/*`; tapping `Assistente` shows the failure message and `Gerente` stays checked.
- **Writes.** Prove each with `query`: `member.role` after the default role and `Tornar admin`, `project_member` rows after the project menu, `Desfazer` and `Tornar admin`, no `member` row after the removal.
- **Gone.** After removing Gabriela, `page.goto("/people/<her id>")` lands on `/people` with the warning.

## Gotchas

- The seed's Construtora Horizonte has 10 people: Ana, Bruno and Marina are admins; Gabriela Souza is on no project; Heitor Barros is only on delivered projects, so his page has no project menu.
