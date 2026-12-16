const TWO_PAGE_PLAN = "apps/e2e/fixtures/two-page-plan.pdf";
const SCANNED_PLAN = "apps/e2e/fixtures/scanned-plan.pdf";
const IPHONE_IOS_18 =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const IPHONE_IOS_17 =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1";
const IPAD_DESKTOP_MODE_SAFARI_17 =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15";
const PDF_READER = /\/assets\/(pdfReader|pdf\.worker)[^/]*\.m?js$/;
const PDF_DECODERS = /\/assets\/(jbig2|openjpeg)-[^/]*\.wasm$/;

export default async function uploadPlan({ page, context, shot: rawShot, note, expect, query, device }) {
	const shot = async (name, options) => {
		await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
		await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
		await rawShot(name, options);
	};
	await context.addInitScript(() => {
		const userAgent = localStorage.getItem("verify-user-agent");
		if (userAgent) Object.defineProperty(Navigator.prototype, "userAgent", { get: () => userAgent, configurable: true });
	});
	const requests = [];
	page.on("request", (request) => requests.push({ method: request.method(), url: request.url() }));
	const readerRequests = () => requests.filter((r) => PDF_READER.test(new URL(r.url).pathname));
	const decoderRequests = () => requests.filter((r) => PDF_DECODERS.test(new URL(r.url).pathname));
	const pick = async (files) => {
		const chooser = page.waitForEvent("filechooser");
		await page.getByRole("button", { name: /^(Escolher arquivo|Trocar)$/ }).click();
		await (await chooser).setFiles(files);
	};
	const naturalSize = (image) => image.evaluate((i) => `${i.naturalWidth}x${i.naturalHeight}`);

	const [jardins] = await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = 'Residencial Jardins' AND o.name = 'Construtora Horizonte'");
	const [unit903] = await query("SELECT l.id FROM location l JOIN location floor ON floor.id = l.parent_id WHERE l.project_id = $1 AND l.type = 'unit' AND l.name = '903' AND floor.name = '9º andar'", [jardins.id]);
	const route = `/projects/${jardins.id}/plans/new?location=${unit903.id}`;

	await page.goto("/projects");
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	if (device === "phone") await page.evaluate((ua) => localStorage.setItem("verify-user-agent", ua), IPHONE_IOS_18);

	await page.goto(route);
	await expect(page.getByRole("heading", { level: 1, name: "Subir planta" })).toBeVisible();
	await expect(page.getByRole("link", { name: "903" })).toBeVisible();
	const choice = page.getByRole("region", { name: "Arquivo da planta" });
	await expect(choice.getByText("PNG, JPEG ou PDF · até 50 MB")).toBeVisible();
	expect(await page.locator("input[type=file]").getAttribute("accept")).toBe("image/png,image/jpeg,application/pdf");
	expect(readerRequests()).toEqual([]);
	await shot("file-choice");

	await pick(TWO_PAGE_PLAN);
	await expect(page.getByText("two-page-plan.pdf · 2 páginas")).toBeVisible();
	note(`pdf reader requests after the PDF: ${readerRequests().map((r) => new URL(r.url).pathname).join(", ")}`);
	expect(readerRequests().length).toBeGreaterThanOrEqual(2);
	const pages = page.getByRole("list", { name: "Páginas do PDF" });
	const first = pages.getByRole("button", { name: "Pavimento tipo Página 1" });
	const second = pages.getByRole("button", { name: "Página 2 Sem título" });
	await expect(first).toBeVisible();
	await expect(second).toBeVisible();
	await expect(pages.locator("img")).toHaveCount(2);
	if (device === "phone") {
		await expect(page.getByRole("button", { name: "Continuar" })).toBeDisabled();
	}
	await shot("pages");

	await second.click();
	await expect(second).toHaveAttribute("aria-pressed", "true");
	await shot("page-chosen");

	if (device === "phone") {
		await page.getByRole("button", { name: "Continuar" }).click();
		const steps = page.getByRole("list", { name: "Passos" });
		await expect(steps.getByRole("listitem").filter({ hasText: "Prévia" })).toHaveAttribute("aria-current", "step");
		await expect(steps.getByText("Feito:")).toHaveCount(1);
	}
	const preview = page.getByRole("img", { name: "Prévia da página 2" });
	await expect(preview).toBeVisible();
	await expect.poll(() => naturalSize(preview)).toBe("2896x4096");
	await preview.evaluate((i) => i.decode());
	if (device === "phone") {
		const zoomIn = await page.getByRole("button", { name: "Aproximar" }).boundingBox();
		const bar = await page.getByRole("button", { name: "Voltar" }).locator("..").boundingBox();
		const plan = await preview.boundingBox();
		note(`phone preview ${Math.round(plan.width)}x${Math.round(plan.height)} at y ${Math.round(plan.y)}, zoom bottom ${Math.round(zoomIn.y + zoomIn.height)}, bar top ${Math.round(bar.y)}`);
		expect(zoomIn.y + zoomIn.height).toBeLessThanOrEqual(bar.y);
		expect(plan.y + plan.height).toBeLessThanOrEqual(bar.y);
	}
	if (device === "desktop") await page.getByRole("heading", { level: 2, name: "Prévia" }).evaluate((h) => h.scrollIntoView({ block: "start" }));
	await shot("preview", { screenOnly: true });

	const before = await preview.boundingBox();
	await page.getByRole("button", { name: "Aproximar" }).click();
	await expect.poll(async () => (await preview.boundingBox()).width).toBeGreaterThan(before.width * 1.2);
	await shot("preview-zoomed", { screenOnly: true });
	await page.getByRole("button", { name: "Afastar" }).click();
	await expect.poll(async () => Math.round((await preview.boundingBox()).width)).toBe(Math.round(before.width));

	await page.getByRole("button", { name: "Recortar" }).click();
	await expect(page.getByText("Arraste os cantos até a unidade")).toBeVisible();
	const planBox = await preview.boundingBox();
	const startBox = await page.getByTestId("crop-box").boundingBox();
	expect(Math.abs(startBox.width / planBox.width - 0.8)).toBeLessThan(0.02);
	expect(Math.abs(startBox.height / planBox.height - 0.8)).toBeLessThan(0.02);
	await shot("crop-start", { screenOnly: true });
	const corner = await page.getByTestId("crop-corner-top-left").boundingBox();
	await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
	await page.mouse.down();
	await page.mouse.move(planBox.x - 10, planBox.y - 10, { steps: 8 });
	await page.mouse.up();
	await expect(page.getByText("Arraste os cantos até a unidade")).toBeHidden();
	const cropped = page.getByRole("img", { name: "Recorte da página 2" });
	await expect.poll(() => naturalSize(cropped)).toBe("2896x4096");
	note(`crop top-left to the corner: ${await naturalSize(cropped)}`);
	await shot("crop-moved", { screenOnly: true });
	await page.getByRole("button", { name: "Página inteira" }).click();
	await expect(cropped).toHaveCount(0);

	const png = await preview.evaluate(async (image) => {
		const bytes = new Uint8Array(await (await fetch(image.src)).arrayBuffer());
		let text = "";
		for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
		return btoa(text);
	});
	await pick({ name: "Detalhe do banheiro.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
	const imagePreview = page.getByRole("img", { name: "Prévia da imagem" });
	await expect(imagePreview).toBeVisible();
	await expect(page.getByText("Detalhe do banheiro.png", { exact: true })).toBeVisible();
	await expect(page.getByRole("list", { name: "Páginas do PDF" })).toHaveCount(0);
	expect(await naturalSize(imagePreview)).toBe("2896x4096");
	if (device === "phone") {
		await expect(page.getByRole("list", { name: "Passos" }).getByRole("listitem")).toHaveText(["1Prévia", "2Detalhes"]);
		await expect(page.getByRole("button", { name: "Voltar" })).toHaveCount(0);
	}
	await imagePreview.evaluate((i) => i.decode());
	await shot("image-preview", { screenOnly: true });

	await pick({ name: "Planta baixa.dwg", mimeType: "application/octet-stream", buffer: Buffer.alloc(2_400_000) });
	await expect(page.getByRole("alert")).toHaveText("Escolha um PNG, JPEG ou PDF.");
	await expect(imagePreview).toBeVisible();
	await shot("wrong-type-keeps-file", { screenOnly: true });

	await page.goto(route);
	await pick({ name: "Projeto executivo.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(52_300_000) });
	await expect(choice.getByRole("alert")).toHaveText("O arquivo tem 52,3 MB. O limite é 50 MB.");
	await expect(page.getByRole("list", { name: "Páginas do PDF" })).toHaveCount(0);
	await shot("too-big");

	await pick({ name: "Planta cortada.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\n1 0 obj\n<< /Type /Catalog") });
	await expect(choice.getByRole("alert")).toHaveText("Não deu para abrir este PDF. Escolha outro arquivo.");
	await shot("broken-pdf");

	expect(decoderRequests()).toEqual([]);
	await pick(SCANNED_PLAN);
	await expect(page.getByText("scanned-plan.pdf · 2 páginas")).toBeVisible();
	const scannedPages = page.getByRole("list", { name: "Páginas do PDF" });
	await expect(scannedPages.locator("img")).toHaveCount(2);
	await expect.poll(() => decoderRequests().length).toBe(2);
	note(`pdf decoder requests after the scanned PDF: ${decoderRequests().map((r) => new URL(r.url).pathname).join(", ")}`);
	await shot("scanned-pages");
	await scannedPages.getByRole("button", { name: "Página 1 Sem título" }).click();
	if (device === "phone") await page.getByRole("button", { name: "Continuar" }).click();
	const scannedPreview = page.getByRole("img", { name: "Prévia da página 1" });
	await expect.poll(() => naturalSize(scannedPreview)).toBe("4096x2894");
	await scannedPreview.evaluate((i) => i.decode());
	if (device === "desktop") await page.getByRole("heading", { level: 2, name: "Prévia" }).evaluate((h) => h.scrollIntoView({ block: "start" }));
	await shot("scanned-preview", { screenOnly: true });

	expect(requests.filter((r) => r.method !== "GET")).toEqual([]);
	note(`requests other than GET during the journey: ${requests.filter((r) => r.method !== "GET").length}`);

	const old = device === "phone" ? { ua: IPHONE_IOS_17, line: "PDF pede iOS 18 ou mais novo.", name: "ios-17" } : { ua: IPAD_DESKTOP_MODE_SAFARI_17, line: "PDF pede Safari 18 ou mais novo.", name: "safari-17" };
	await page.evaluate((ua) => localStorage.setItem("verify-user-agent", ua), old.ua);
	await page.goto(route);
	await expect(choice.getByText("PNG ou JPEG · até 50 MB")).toBeVisible();
	await expect(choice.getByText(old.line)).toBeVisible();
	expect(await page.locator("input[type=file]").getAttribute("accept")).toBe("image/png,image/jpeg");
	await shot(old.name);
}
