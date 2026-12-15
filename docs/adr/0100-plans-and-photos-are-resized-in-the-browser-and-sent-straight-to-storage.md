# Plans and photos are resized in the browser and sent straight to storage

A pin photo is shrunk on the phone (1600 px on the long side, JPEG quality 0.8, under about 500 KB) before it leaves the device. A plan is accepted up to 25 MB; an image above 4096 px on the long side is downscaled in the browser to 4096 px, and a PDF is rasterized there at the same cap, so storage holds one image per plan and `plan.image_width` and `plan.image_height` stay a single pair of numbers. The API issues a presigned URL for a key it generated and checks the object afterwards; the bytes never pass through it.

Requirements: RF-405, RF-502, RNF-09, RNF-15

## Consequences

- **The original photo never reaches the platform.** The report prints a pin at a few centimetres, so the shrunk photo reads as well, and the problem stays legible; the cost is that a full-resolution photo cannot be recovered later.
- **No image processing on the API.** The API is a long-lived process ([0016](0016-api-is-a-long-lived-process.md)) but holds no image library, and an upload does not hold a request open on a slow site connection. The check afterwards is size and content type, not pixels.
- **The browser needs a PDF renderer.** pdf.js loads only when a PDF is chosen, so it costs nothing for the common image upload.

## Considered Options

- **Resize on the API**: one place to tune, and the original could be kept; it costs CPU and memory per upload and ties a slow phone connection to an open request.
- **Keep the original and resize on read**: needs an image service or a CDN transform, which the hosting choice ([0059](0059-first-deploy-neon-fly-pages.md)) has not made yet; storage cost grows with every full-resolution photo (RNF-15).
- **Store the PDF and render it in each viewer**: the viewer would carry a PDF renderer on every phone and pin coordinates would depend on the page box; rejected for the field screen that must open fast.
