# Project filters, search and sort

On `/projects` a user narrows the list by name, by status (`Em andamento`, `Entregue`, `Todas`) and, as an admin, by manager, and orders it (`Meu uso recente`, `Mais recentes`, `Nome A–Z`, `Atividade recente`). `Meu uso recente` is the default: the projects someone added that person to through Adicionar pessoas and they have not opened yet come first, then the projects that person last entered or changed, and it is left out of the address, like the other defaults. `Atividade recente` still means the project's last change by anyone. Every choice that is not a default is written to the address, so a filtered list can be reloaded or shared. The desktop has these controls in a toolbar; the phone keeps search on screen and the rest in a `Filtros` sheet.

## Sub-features

- `filters-search` filters by name as the user types, and `Limpar busca` clears it.
- `filters-status` switches between projects in progress, delivered and all.
- `filters-manager` (admin only) shows the projects of one manager, picked from a searchable list that ignores accents and case.
- `filters-sort` reorders the list.
- `filters-clear` resets every filter with `Limpar filtros`.
- `filters-phone-sheet` applies the same choices from the phone sheet, whose button previews the count (`Ver 2 obras`).
- `filters-phone-chips` shows each active status or manager filter as a chip under the phone search; tapping one removes only that filter.
- `filters-phone-sticky` keeps the search field at the top of the phone viewport after the app header scrolls away. This is a capture check, not a CI test.
- `filters-empty` shows `Nenhuma obra encontrada` when nothing matches.

## How to get to it (user POV)

- Desktop: the toolbar above the list.
- Phone: the search field above the list, and the `Filtros` button for everything else.
- Any device: an address with `?q=`, `?status=`, `?manager=` or `?sort=`.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`.
- Run with `--as admin`; `filters-manager` does not exist for a manager.

- **Search.** `page.getByRole("textbox", { name: "Buscar obra pelo nome" }).fill("Aurora")`. The list narrows to `Edifício Aurora` and the address gains `q=Aurora`. `page.getByRole("button", { name: "Limpar busca" }).click()` restores `14 obras`.
- **Desktop manager.** `page.getByRole("button", { name: "Gerente: Todos" }).click()` opens `page.getByRole("dialog", { name: "Gerente" })` with `getByRole("combobox", { name: "Buscar gerente" })` focused. Fill `die`, then `page.getByRole("option", { name: "Diego Almeida" }).click()` (or press Enter). The address matches `/projects?manager=`, `2 obras` is visible with `Edifício Aurora` and `Condomínio Porto Belo`, and `Residencial Jardins` is hidden. Esc closes the list without changing the address.
- **Desktop clear.** `page.getByRole("button", { name: "Limpar filtros" }).click()`. The address is `/projects` and `14 obras` is back.
- **Desktop status.** `page.getByRole("radio", { name: "Entregue" }).click()`. The address gains `status=delivered` and the delivered projects (`Residencial Vila Nova`, `Edifício Lagoa Azul`, `Condomínio Bela Vista`) are listed.
- **Desktop sort.** The trigger reads `Ordenar: Meu uso recente` and the address has no `sort`. `page.getByRole("button", { name: /^Ordenar:/ }).click()`, then `page.getByRole("menuitemradio", { name: "Nome A–Z" }).click()`. The address gains `sort=name` and the first card is `Condomínio Porto Belo`. `Atividade recente` stays in the menu.
- **Phone sheet.** `page.getByRole("button", { name: "Filtros" }).click()`; in `page.getByRole("dialog", { name: "Filtros" })` the order is Status, Gerente, Ordenar. Click `getByRole("button", { name: "Gerente: Todos os gerentes" })`: the same sheet becomes `dialog` `Gerente`, with `Voltar aos filtros` and a search that is not focused. Click `getByRole("option", { name: "Diego Almeida" })`, which returns to `Filtros`, then `getByRole("button", { name: "Ver 2 obras" })`. The address matches `/projects?manager=` and `page.getByText("2 obras", { exact: true })` is visible. With a filter active the button is named `Filtros, 1 ativo`.
- **Phone chips.** With a filter applied, `page.getByRole("button", { name: "Remover filtro Gerente: Diego Almeida" }).click()` drops `manager` from the address and keeps the other filters.
- **Phone sticky filters** (`device === "phone"`). Scroll a card below the first screen into view. The app header leaves the viewport and `page.getByRole("textbox", { name: "Buscar obra pelo nome" })` stays at the top. `shot` before and after the scroll.
- **No match.** Search `zzz`. `Nenhuma obra encontrada` is visible.

## Gotchas

- Search is debounced; wait for the address or the list, not a fixed sleep.
- `2 obras` also matches `12 obras` and `Ver 2 obras` unless `{ exact: true }`.
- On the phone the sheet's choices apply only on `Ver … obras`; closing the sheet discards them.
- On the phone the search field stays at the top after the app header scrolls away. A field that scrolls off with the header is a defect.
