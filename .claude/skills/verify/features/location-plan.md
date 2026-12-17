# Location plan

A unit, a floor and a common area have two tabs, `Planta` and `Local`, a segmented control (`radio` roles) under the page band; a tower has none. A unit and a common area open on `Planta`, a floor on `Local`, and the choice lives in the address as `?tab=plan` or `?tab=local`. `Local` opens with `Pendentes`, one number per discipline, then holds what the page showed before the tabs: rooms, typology, disciplines and, on a floor, its units. `Planta` shows one chip per current plan of the location, the selected plan's image with its name in a pill, the zoom buttons, the plan's pins drawn on it and the `Pins` list of that plan.

## Sub-features

- `plan-tabs` switches between `Planta` and `Local`; a reload or the browser's back button returns to the tab in the address.
- `local-pending` opens `Local` with `Pendentes`: a tile per discipline turned on at the location, and per discipline turned off there that still has pending pins, each with its color dot, its name and its pending pins at this location on its own plan, the Geral plan and earlier revisions (`GET …/locations/<id>/pending-pins`), `0` when none. `Ajuda: Pendentes` opens `Soma os pins pendentes de cada disciplina.` and `Conta os da planta dela, os da Geral e os da revisão anterior.`. A failed read shows `Não foi possível carregar os pendentes. Confira sua conexão e tente de novo.` with `Tentar de novo`.
- `plan-chips` shows one chip per current plan (a plan whose `supersededAt` is null), in the catalog's discipline order: the discipline's color dot, its name and the plan's pending pins, read as `Geral 7 pendentes` (`1 pendente`). The selected chip is pressed and its plan id goes to the address as `?plan=<id>`; an id that is not a current plan of this location opens the first current plan instead. A previous revision never gets a chip.
- `plan-missing-chip` shows a dashed chip with a plus for Geral and for each discipline with its own plan that is turned on at the location and has no current plan there (`Subir planta: Elétrica`). It opens `Subir planta` with `?location=<id>&discipline=<id>`. A discipline without its own plan, or one turned off at the location, gets none.
- `plan-viewer` draws the plan from `/api/files/<fileId>` with the name in a pill at the top left and `Aproximar` / `Afastar` at the bottom right; a drag pans when zoomed. On a phone it runs from edge to edge of the screen, with the `Pins` list under it; on a computer (`lg`) it sits left and the list fills the 440 px column on the right, its heading level with the chips.
- `plan-pins` draws each listed pin on the plan as a map-pin marker (`img` named `Pin 3`, or `Pin 3, concluído`) in its discipline's color, its tip on the pin's `x`, `y` fraction of the image. The plan shows the same pins as the list's filter.
- `pin-list` lists the selected plan's pins, read once with `GET …/plans/<planId>/pins?status=all`, in a `list` named `Pins`. Each card shows the marker, the title on one line (ellipsis when longer), then room, discipline (only on the Geral plan) and company joined by ` · `, `Sem empresa` when the pin has none, and the photo count (`2 fotos`).
- `pin-status` completes a pin from its card (`Concluir pin 3`) or from its detail (`Concluir`, `Reabrir`), with no reload: the list, the marker and the chip's count follow. Completing toasts `Pin 3 concluído.` with `Desfazer`, which reopens it. A delivered project shows neither button.
- `pin-delete` lives in the detail's `Ações do pin 3` menu: `Excluir pin` for the pin's author, the project's manager and the organization's admin, a disabled `Só o autor ou o gerente exclui` for anyone else. The confirmation (`alertdialog` `Excluir o pin 3?`) counts what goes with it, `2 fotos e 1 comentário saem junto.`, and a delete returns to the list with `Pin 3 excluído.`.
- `pin-filter` is a segmented control (`radio` roles) labelled `Mostrar`: `Pendentes <n>`, checked by default, lists the pending pins; `Todos <n>` adds the completed ones after them, the title grey, the `Concluído` badge and the white marker with a check. The choice survives a change of plan, not a reload.
- `pin-create` opens `Pin novo` (a `form` of that name) in place of the `Pins` list when someone taps the plan of a project that is not delivered: an unnumbered marker (`img` named `Pin novo, selecionado`) sits on the tapped point, and another tap moves it, keeping what was typed. On a phone the plan shrinks to its natural height and `Cancelar` / `Salvar pin` sit in a bar fixed to the bottom; on a computer (`lg`) the form fills the right column. Fields: `Fotos` (the first required, through the photo field's `photo-input`), `Título` (1 to 60, with `N de 60`), `Descrição` (optional), `Cômodo` (the location's rooms; absent where it has none, as on a floor), `Disciplina` (a `radiogroup`, only on the Geral plan) and `Empresa` (`Sem empresa` or the active companies of the discipline, filled in when exactly one serves it). Nothing is sent before `Salvar pin`, which uploads each photo and its thumbnail, then `POST …/pins` with an id made on the device; the toast reads `Pin 4 salvo.` and the list comes back. Without signal it warns `Sem conexão. O pin não foi salvo, e as fotos continuam aqui.` and the button becomes `Tentar de novo`, which sends the same ids. While it sends, the photos, the fields and the point stay put. A room, discipline or company the API refuses is cleared, with the reason under its field, and its options are read again. A Geral plan where no specific discipline applies opens no `Pin novo`.
- `pin-empty` shows `Nenhum pin nesta planta` for a plan without pins, and `Nenhum pin pendente` under `Pendentes` when every pin is completed.
- `plan-empty` shows `Nenhuma planta neste local` with a `Subir planta` button when the location has no current plan.
- `plan-upload-entry` adds `Subir planta` to the page: an outline button in the band on a computer, an item of the page's actions menu on a phone.
- `plan-delivered` keeps the plans readable in a delivered project and shows no upload entry: no dashed chip, no button and no menu, and a tap on the plan opens no `Pin novo`.

## How to get to it (user POV)

- Tap a project card on `/projects`, then a tower card and a unit on the façade, a floor label, or a common area.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`.
- The seed has no plans. Save one through the API the screen uses, as `apps/e2e/plans/savePlan.ts` does: `POST /api/projects/<id>/files` with `purpose: "plan"`, a `PUT` of `apps/e2e/fixtures/floor-plan.jpg` (1600×1131) to the `uploadUrl` it answers, `POST …/files/<fileId>/confirm`, then `POST /api/projects/<id>/plans` with the file, the location ids, the discipline and the name. Use `page.request`, which carries the session cookie.

Steps:

- **Tabs.** Open unit 903 of `Residencial Jardins` from Torre A's façade and check `Planta` is checked; open `Local` and check `Disciplinas`; open the 9º andar and check `Local` is checked with its unit list.
- **Chips.** Save two Geral plans and one Hidráulica plan for 903, open `…/locations/<903>?plan=<older Geral id>` and check the newer Geral is pressed, the image's `naturalWidth` is 1600 and no chip shows the older one.
- **Zoom.** Tap `Aproximar` and poll the image's on-screen width until it grows.
- **Missing chip.** Tap `Subir planta: Elétrica` and check the address carries the location and the discipline.
- **Pins.** Create pins with `POST /api/projects/<id>/pins`, each with one to three photos uploaded like the plan (`purpose: "pin_photo"` and `"thumbnail"`, the same fixture works), as `apps/e2e/pins/createPin.ts` does. Unit 903 has rooms (`Sala`, `Cozinha`, `Banheiro`…) from `GET …/locations/<903>`; contractors come from `POST …/contractors` then `PATCH` with `disciplineIds`. Open 903 and check `Pendentes <n>` is checked, each card's text, and each marker's tip against the image's bounding box.
- **New pin.** Open 903 on a Geral plan, tap the image (`page.touchscreen.tap` on the phone, `page.mouse.click` on a computer, at whole pixels), attach `apps/e2e/fixtures/shower-photo.jpg` (2416×4032) to `photo-input`, fill `Título`, pick `Cômodo` and `Disciplina`, press `Salvar pin`, reload and check the `Pin 1` marker's tip against the tapped point. The stored photo is 1227×2048, as `apps/e2e/tests/new-pin.spec.ts` checks through `/api/files/<fileId>`.
- **New pin on a floor and a common area.** Save a Geral plan for the 9º andar and one for Torre A's `Salão de festas`. Open the floor with `?tab=plan`, tap its plan, check the form has no `Cômodo`, save and check `Pin 1 salvo.`; do the same on the common area, picking `Cômodo` when it lists rooms.
- **Geral without a discipline.** A floor starts with only Hidráulica and Elétrica: turn both off at the 9º andar with `PUT …/locations/<floorId>/disciplines/<disciplineId>` and `{ "applies": false }`, reopen its Geral plan, tap it and check no `Pin novo` opens.
- **Lost answer.** Before `Salvar pin`, `page.route("**/api/projects/*/pins", …)` lets the `POST` reach the API with `route.fetch()` and then calls `route.abort("failed")`. The form says `Não foi possível salvar o pin. Confira sua conexão e tente de novo.`; `page.unroute`, press `Tentar de novo`, and check `Pin 1 salvo.`, one card in `Pins` and one item in `GET …/plans/<planId>/pins`.
- **Delivered.** `POST /api/projects/<id>/delivery`, reopen 903 and check the image still loads and no `Subir planta` link or `Ações da unidade` button is left.

## Gotchas

- Most structure journeys read `Local` content on a unit or common area: they open it with `?tab=local` or tap `Local` first.
- The upload entry lives in the band on a computer and in the actions menu on a phone, so a journey that lists the menu items differs per device.
- A pin's card glyph and its marker on the plan share the name `Pin 3`: scope a marker to the plan's `region` (`Planta: <name>`) and a card to the `Pins` list.
- A locator click on the plan's `img` waits forever: Playwright reports the image box around it (`div.relative.w-full`, which holds the tap handler) as intercepting the pointer. Tap the screen point instead. Chrome rounds a mouse event to whole pixels, so derive the expected fraction from the pixel you tapped.
- The markers take no pointer events; the image box decides from the tap's position. A tap within 22 px of a saved marker's head counts as that marker's and opens no `Pin novo`, so tap away from saved pins. The `Pin novo` marker is not counted: a tap beside it moves it.
- The chip's count reads the plan's `pendingPins`, which the list filter does not change; completing, reopening or deleting a pin reads it again.
