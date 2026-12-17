# Project contractors

From `Configuração da obra`, the `Empresas da obra` card counts the project's contractors (*empresas executoras*) and `Abrir empresas` opens `/projects/<id>/contractors`: the back link `Configuração da obra`, the title, the project's name and two lists, `Ativas` and `Desativadas`, each contractor with the disciplines it serves (a color dot and the name, or `Sem disciplina`) and its pending pins (`nenhum pendente` when it has none; the count is real). `Nova empresa` and `Editar empresa` take a name and the project's disciplines; deactivating asks first and moves the contractor to `Desativadas`, reactivating does not ask. The admin, the project's manager and its assistant all write; a delivered project is read-only.

## Sub-features

- `contractors-line` shows, in `Configuração`, the card `Empresas da obra` after `Tipologias` with `N ativa(s) · N desativada(s)`, or `Nenhuma empresa cadastrada.`, and the link `Abrir empresas`; the desktop side navigation lists `Empresas` after `Tipologias`. A delivered project adds `Só leitura.`.
- `contractors-list` shows `Ativas` with its count and, only when one exists, `Desativadas`; an empty project reads `Nenhuma empresa ativa.`. `Nova empresa` sits beside the title on the desktop and at the end of `Ativas` on the phone.
- `contractors-help` opens, from the `?` beside `Desativadas` (`Ajuda: Desativadas`), `Não aparecem na lista de pin novo.` and `Os pins delas continuam com elas.`; a second tap closes it.
- `contractors-create` opens `Nova empresa` with `Nome` and one checkbox per discipline but the general one. An empty name shows `Escreva o nome da empresa.` and a name already in the project, ignoring accents and case, `<nome> já existe nesta obra.` under the field, sending nothing. `Salvar` creates it, sets its disciplines, toasts `<nome> entrou na obra.` and lists it in `Ativas`.
- `contractors-edit` opens `Editar empresa` from the row or from `Ações de <nome>` → `Editar`, with the current name and disciplines; `Salvar` toasts `Empresa salva.`, `Cancelar` changes nothing, and an unchanged form closes without a request.
- `contractors-deactivate` opens, from `Ações de <nome>` → `Desativar`, the alert dialog `Desativar <nome>?` (a sheet on the phone) with one fact per line: `Sai da lista de pin novo.` and, when it has pending pins, `N pendentes continuam com ela.`. `Cancelar` and `Escape` keep it active; `Desativar` toasts `<nome> desativada.` and moves it to `Desativadas`, recording who and when.
- `contractors-reactivate` brings a deactivated contractor back from `Ações de <nome>` → `Reativar` at once, toasting `<nome> voltou para a lista de pin novo.` and clearing who and when.
- `contractors-delivered` shows, on a delivered project, both lists, the lock line `A obra foi entregue: as empresas não podem mais ser alteradas.` and no `Nova empresa`, row button or menu.
- `contractors-states` shows `Salvando…` and `Desativando…` while sending, the server's refusal of a taken name under the field, a destructive alert above the buttons when a save or a deactivation fails, an error toast when a reactivation fails, and the read-only view when a write finds the project delivered. Not reachable on a healthy instance; the web route tests cover them.

## How to get to it (user POV)

- Open a project from `/projects`, tap `Configuração da obra`, then `Abrir empresas` in the `Empresas da obra` card (or `Empresas` in the desktop side navigation, then the link).
- Open `/projects/<id>/contractors` directly.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`.
- The seed has no contractor: the journey creates them on `Residencial Jardins`, whose disciplines include the extras `Pintura` and `Piscina`.
- Run `.claude/skills/verify/journeys/contractors.ts` with `--as admin`, `--as manager` (Carla) and `--as assistant` (Elisa), each on `--device both`. The admin and manager runs also open the delivered `Residencial Vila Nova`; Elisa is not on it.

- **Line.** In `page.getByRole("region", { name: "Empresas da obra" })`, `Nenhuma empresa cadastrada.` and the link `Abrir empresas`, which lands on `/projects/<uuid>/contractors`.
- **List.** `page.getByRole("region", { name: "Ativas" })` reads `Nenhuma empresa ativa.`; `getByRole("region", { name: "Desativadas" })` has no match.
- **Create.** `getByRole("button", { name: "Nova empresa" })`, then in `getByRole("dialog", { name: "Nova empresa" })`: `Salvar` with an empty `Nome` shows the empty-name error; fill `Luz Forte Elétrica`, tick `Pintura`, `Salvar`. Create `Wack Hidráulica` with no discipline; its row reads `Sem disciplina`. `luz forte eletrica` shows `Luz Forte Elétrica já existe nesta obra.`.
- **Database.** `SELECT c.name, c.deactivated_at, c.deactivated_by, array_agg(d.name) FROM contractor c LEFT JOIN contractor_discipline cd ON cd.contractor_id = c.id LEFT JOIN discipline d ON d.id = cd.discipline_id WHERE c.project_id = $1 GROUP BY c.id` holds each contractor with its disciplines.
- **Edit.** Tap the `Wack Hidráulica` row, `Cancelar`; then `Ações de Wack Hidráulica` → `Editar`, rename to `Wack Instalações`, tick `Piscina` and `Pintura`, `Salvar`.
- **Deactivate.** `Ações de Luz Forte Elétrica` → `Desativar`: `getByRole("alertdialog", { name: "Desativar Luz Forte Elétrica?" })` shows `Sai da lista de pin novo.` only. `Cancelar`, then `Escape`, keep it active; `Desativar` moves it to `Desativadas`, and `deactivated_at` and `deactivated_by` (the signed-in user's id) are set.
- **Help.** `getByRole("button", { name: "Ajuda: Desativadas" })` opens both lines; a second click hides them.
- **Reactivate.** `Ações de Luz Forte Elétrica` → `Reativar`: the toast, the row back in `Ativas`, no alert dialog, `Desativadas` gone, both columns null.
- **Delivered (admin and manager).** `page.goto("/projects?status=delivered&q=Vila Nova")`, open it, `Configuração da obra`: the line shows `Só leitura.`; `Abrir empresas` shows the lock line and no `Nova empresa` or `Ações de` button.

## Gotchas

- `Configuração da obra` is the back link here and the header link on the project home: both are links with that name, one per page.
- A dropdown menu hides the rest of the page from the accessibility tree while it closes, so a `toHaveCount(0)` right after a menu item passes before the list updates: wait on the row in its new list first.
- A contractor's pending pin count is real. Create a pin assigned to it through the API and the row and the deactivation confirmation show that number. The scripted journey creates no pin, so its confirmation shows only `Sai da lista de pin novo.`.
