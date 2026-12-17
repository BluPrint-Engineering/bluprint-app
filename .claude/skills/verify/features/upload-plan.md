# Upload plan

`/projects/:projectId/plans/new` (Subir planta) takes one plan file from the device, a PNG, JPEG or PDF of up to 50 MB, and shows it as the plan will be: a PDF lists its pages with the title its bookmarks give each one or `Sem título`, and the chosen page becomes a PNG of up to 4096 px on the long side, drawn in the browser; an image goes straight to the preview. The preview spans the width, no taller than the screen leaves it, and zooms with the plan's `Aproximar` and `Afastar`. The file never leaves the device on this screen: saving it is a later step, so nothing is sent. The phone walks the steps as blocks (`Página`, `Prévia`, `Detalhes`) with the action in a bottom bar; the desktop shows the pages and the preview on one page. The location page links here; the `location` and `discipline` search parameters carry the origin.

## Sub-features

- `upload-entry` opens the route with `?location=<id>`: the back link names the location (a unit in mono) and goes to its page; without it the link is `Obra`. The file choice says `PNG, JPEG ou PDF · até 50 MB` and its input accepts `image/png,image/jpeg,application/pdf`, one file.
- `upload-pdf-pages` opens a PDF: the band shows `<file> · N páginas` with `Trocar`, and `Páginas do PDF` lists one card per page with its thumbnail, its bookmark title over `Página N`, or `Página N` over `Sem título`. The chosen card is pressed and carries a check. On the phone `Continuar` stays disabled until a page is chosen.
- `upload-preview` draws the chosen page as a PNG (2896×4096 for an A4 portrait page) under `Prévia`, with `Aproximar` and `Afastar`. On the phone it spans the width but stays between the step blocks and the bottom bar, so a portrait page narrows and the zoom buttons stay on screen. On the phone the step blocks show `Página` done with a check, `Prévia` current and `Detalhes` next, and `Voltar` returns to the pages.
- `upload-crop` adds `Recortar` at the preview's bottom left. It opens a box with four corner handles 10% in from each edge and the hint `Arraste os cantos até a unidade`, which goes at the first touch. The area inside shows the final image, `Recorte da página N` or `Recorte da imagem`: a PDF crop is drawn again from the PDF up to 4096 px on the crop's own long side (90% of A4 portrait's width and the full height gives 2607×4096; 90% of both gives 2896×4096), an image crop keeps the image's own pixels up to 4096×4096 px of area, the most an iPhone canvas draws, and shrinks above that on every device, keeping its proportions (the 1600×1131 `floor-plan.jpg` fixture gives 1440×1018 for the same 90%). `Página inteira` (PDF) or `Imagem inteira` takes the box away. Changing the page or the file also drops it.
- `upload-scanned` draws a scanned PDF too: a black-and-white page (CCITT fax or JBIG2) and a JPEG 2000 page decode through pdf.js's decoders, which the app serves as `/assets/jbig2-*.wasm` and `/assets/openjpeg-*.wasm` and loads only when such a page draws.
- `upload-image` opens a PNG or JPEG straight on the preview (`Prévia da imagem`); on the phone the steps are only `Prévia` and `Detalhes`.
- `upload-errors` refuses another type with `Escolha um PNG, JPEG ou PDF.` and a file above the cap with `O arquivo tem N MB. O limite é 50 MB.`, keeping the file already open. A PDF that does not open goes back to the file choice with `Não deu para abrir este PDF. Escolha outro arquivo.`, or `Este PDF tem senha. Escolha uma cópia sem senha.` for a locked one.
- `upload-old-iphone` on an iPhone below iOS 18 accepts only `image/png,image/jpeg`, says `PNG ou JPEG · até 50 MB` and adds `PDF pede iOS 18 ou mais novo.`. An iPad in desktop mode or a Mac with Safari below 18 sends a Mac Safari user agent and gets the same choice with `PDF pede Safari 18 ou mais novo.`.
- `upload-on-device` loads the PDF reader (`/assets/pdfReader-*.js` and `/assets/pdf.worker.min-*.mjs`) only once a PDF is chosen on this route, and sends no request other than `GET` through the whole flow.

## How to get to it (user POV)

- On a unit, floor or common area in an active project, open `Subir planta` from the page actions or the empty state. A dashed discipline chip opens the same page with `discipline` in the URL.

## Driving it with drive.ts

Preconditions:

- `instance.ts doctor` prints no `FAIL`.
- Run `.claude/skills/verify/journeys/upload-plan.ts` with `--as admin` on `--device both`. It opens unit 903 of `Residencial Jardins` (Torre A, 9º andar) and uses `apps/e2e/fixtures/two-page-plan.pdf`: page 1 A3 landscape with the bookmark `Pavimento tipo`, page 2 A4 portrait with none; and `apps/e2e/fixtures/scanned-plan.pdf`: page 1 a black-and-white CCITT scan of a floor plan, page 2 a JPEG 2000 scan of a façade, both A4 landscape.

- **Entry.** The journey checks the accept list, the `903` back link and that no PDF reader chunk was requested before the PDF.
- **Pages.** It picks the fixture through the file chooser, waits for both thumbnails and chooses page 2.
- **Preview.** It continues on the phone, checks the preview's natural size `2896x4096` and, on the phone, that the plan and `Aproximar` end above the bottom bar, then zooms in and out.
- **Image.** It feeds the rendered page back as `Detalhe do banheiro.png` and checks the image opens straight on the preview.
- **Errors.** It picks a `.dwg`, a 52,3 MB PDF and a truncated PDF, each with its message.
- **Scanned.** It picks the scanned fixture, checks both decoders are fetched only then, and draws page 1 at `4096x2894`; then it checks no request other than `GET` was sent.
- **Old iPhone.** On the phone it reloads with an iOS 17 user agent, on the desktop with an iPad desktop-mode Safari 17 user agent, and checks the accept list and the line.

## Gotchas

- Playwright's `iPhone 13` user agent says iOS 15, which the screen treats as an old iPhone. The journey and `apps/e2e/tests/upload-plan.spec.ts` give the phone an iOS 18 user agent; the journey keeps it in `localStorage` (`verify-user-agent`) so it can switch to an older Safari mid-run.
- WebKit can paint a large preview a moment after the image reports its size; take the phone's preview shot after `decode()` and, for an image-heavy page, expect a short blank frame.
- Playwright refuses an in-memory file above 50 MiB, so the over-cap file is 52,3 MB (above 50 MB, under 50 MiB).
