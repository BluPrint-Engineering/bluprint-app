# Location plan

A unit, a floor and a common area have two tabs, `Planta` and `Local`, a segmented control (`radio` roles) under the page band; a tower has none. A unit and a common area open on `Planta`, a floor on `Local`, and the choice lives in the address as `?tab=plan` or `?tab=local`. `Local` holds what the page showed before the tabs: rooms, typology, disciplines and, on a floor, its units. `Planta` shows one chip per current plan of the location, the selected plan's image with its name in a pill, and the zoom buttons. Pins and their list are not on this tab yet.

## Sub-features

- `plan-tabs` switches between `Planta` and `Local`; a reload or the browser's back button returns to the tab in the address.
- `plan-chips` shows one chip per current plan (a plan whose `supersededAt` is null), in the catalog's discipline order: the discipline's color dot, its name and the plan's pending pins, read as `Geral 7 pendentes` (`1 pendente`). The selected chip is pressed and its plan id goes to the address as `?plan=<id>`; an id that is not a current plan of this location opens the first current plan instead. A previous revision never gets a chip.
- `plan-missing-chip` shows a dashed chip with a plus for Geral and for each discipline with its own plan that is turned on at the location and has no current plan there (`Subir planta: Elétrica`). It opens `Subir planta` with `?location=<id>&discipline=<id>`. A discipline without its own plan, or one turned off at the location, gets none.
- `plan-viewer` draws the plan from `/api/files/<fileId>` with the name in a pill at the top left and `Aproximar` / `Afastar` at the bottom right; a drag pans when zoomed. On a phone it runs from edge to edge of the screen; on a computer (`lg`) it sits left and a 440 px column stays free on the right for the pins.
- `plan-empty` shows `Nenhuma planta neste local` with a `Subir planta` button when the location has no current plan.
- `plan-upload-entry` adds `Subir planta` to the page: an outline button in the band on a computer, an item of the page's actions menu on a phone.
- `plan-delivered` keeps the plans readable in a delivered project and shows no upload entry: no dashed chip, no button and no menu.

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
- **Delivered.** `POST /api/projects/<id>/delivery`, reopen 903 and check the image still loads and no `Subir planta` link or `Ações da unidade` button is left.

## Gotchas

- Most structure journeys read `Local` content on a unit or common area: they open it with `?tab=local` or tap `Local` first.
- The upload entry lives in the band on a computer and in the actions menu on a phone, so a journey that lists the menu items differs per device.
