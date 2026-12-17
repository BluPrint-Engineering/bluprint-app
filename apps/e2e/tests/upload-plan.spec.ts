import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";

const TWO_PAGE_PLAN = fileURLToPath(
	new URL("../fixtures/two-page-plan.pdf", import.meta.url),
);
const SCANNED_PLAN = fileURLToPath(
	new URL("../fixtures/scanned-plan.pdf", import.meta.url),
);
const PLAN_PHOTO = fileURLToPath(
	new URL("../fixtures/floor-plan.jpg", import.meta.url),
);
const A4_PORTRAIT_AT_4096_PX = { width: 2896, height: 4096 };
const A4_PORTRAIT_PT = { width: 595.28, height: 841.89 };
const PLAN_PHOTO_PX = { width: 1600, height: 1131 };
const SAME_AREA_INK_OVERLAP_FLOOR = 0.6;
const SCAN_INK_SHARE_FLOOR = 0.01;
const IPHONE_IOS_18 =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

test.use({
	storageState: { cookies: [], origins: [] },
	userAgent: async ({ userAgent, isMobile }, use) => {
		await use(isMobile ? IPHONE_IOS_18 : userAgent);
	},
});

async function createUnit(page: Page) {
	const { admin } = await createOrganization();
	await signInAs(page, admin);

	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Residencial Aroeira", units: 20 },
	});
	expect(created.ok()).toBe(true);

	const tower = randomUUID();
	const floor = randomUUID();
	const unit = randomUUID();
	const structure = await page.request.post(
		`/api/projects/${projectId}/structure`,
		{
			data: {
				locations: [
					{
						id: tower,
						parentId: null,
						type: "tower",
						name: "Torre A",
						position: 0,
					},
					{
						id: floor,
						parentId: tower,
						type: "floor",
						name: "1º andar",
						position: 0,
					},
					{ id: unit, parentId: floor, type: "unit", name: "101", position: 0 },
				],
			},
		},
	);
	expect(structure.ok()).toBe(true);
	return { projectId, unit };
}

async function pickPlan(page: Page, file: string) {
	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("button", { name: "Escolher arquivo" }).click();
	await (await chooser).setFiles(file);
}

async function boxOf(locator: Locator) {
	const box = await locator.boundingBox();
	if (!box) throw new Error(`${locator} has no box`);
	return box;
}

function naturalSize(image: Locator) {
	return image.evaluate((img) => ({
		width: img.naturalWidth,
		height: img.naturalHeight,
	}));
}

async function dragTo(page: Page, handle: Locator, x: number, y: number) {
	const from = await boxOf(handle);
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(x, y, { steps: 8 });
	await page.mouse.up();
}

type Area = { x: number; y: number; width: number; height: number };

async function areaOf(box: Locator, plan: Locator): Promise<Area> {
	const inner = await boxOf(box);
	const outer = await boxOf(plan);
	return {
		x: (inner.x - outer.x) / outer.width,
		y: (inner.y - outer.y) / outer.height,
		width: inner.width / outer.width,
		height: inner.height / outer.height,
	};
}

async function inkOverlap(
	crop: Locator,
	whole: Locator,
	area: Area,
): Promise<number> {
	const pageImage = await whole.elementHandle();
	return crop.evaluate(
		(cropImage, [source, part]) => {
			const width = 200;
			const height = Math.round(
				(width * cropImage.naturalHeight) / cropImage.naturalWidth,
			);
			const ink = (
				image: typeof cropImage,
				sx: number,
				sy: number,
				sw: number,
				sh: number,
			) => {
				const canvas = cropImage.ownerDocument.createElement("canvas");
				canvas.width = width;
				canvas.height = height;
				const context = canvas.getContext("2d");
				context.fillStyle = "#fff";
				context.fillRect(0, 0, width, height);
				context.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);
				const { data } = context.getImageData(0, 0, width, height);
				const dark = [];
				for (let at = 0; at < data.length; at += 4) {
					dark.push(data[at] + data[at + 1] + data[at + 2] < 600);
				}
				return dark;
			};
			const fromCrop = ink(
				cropImage,
				0,
				0,
				cropImage.naturalWidth,
				cropImage.naturalHeight,
			);
			const fromPage = ink(
				source,
				part.x * source.naturalWidth,
				part.y * source.naturalHeight,
				part.width * source.naturalWidth,
				part.height * source.naturalHeight,
			);
			let both = 0;
			let either = 0;
			fromCrop.forEach((dark, at) => {
				if (dark && fromPage[at]) both++;
				if (dark || fromPage[at]) either++;
			});
			return both / either;
		},
		[pageImage, area] as const,
	);
}

function inkShare(image: Locator): Promise<number> {
	return image.evaluate((img) => {
		if (!img.complete || img.naturalWidth === 0) return 0;
		const scale = Math.min(
			1,
			1024 / Math.max(img.naturalWidth, img.naturalHeight),
		);
		const canvas = img.ownerDocument.createElement("canvas");
		canvas.width = Math.round(img.naturalWidth * scale);
		canvas.height = Math.round(img.naturalHeight * scale);
		const context = canvas.getContext("2d");
		context.drawImage(img, 0, 0, canvas.width, canvas.height);
		const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
		let dark = 0;
		for (let at = 0; at < data.length; at += 4) {
			if (data[at] + data[at + 1] + data[at + 2] < 384) dark++;
		}
		return dark / (canvas.width * canvas.height);
	});
}

const HOLD_THUMBNAILS = `{
	const held = [];
	let holding = true;
	const toBlob = HTMLCanvasElement.prototype.toBlob;
	HTMLCanvasElement.prototype.toBlob = function (callback, ...options) {
		toBlob.call(
			this,
			(blob) => (holding ? held.push(() => callback(blob)) : callback(blob)),
			...options,
		);
	};
	window.addEventListener("release-thumbnails", () => {
		holding = false;
		for (const show of held.splice(0)) show();
	});
}`;

async function holdThumbnails(page: Page) {
	await page.addInitScript(HOLD_THUMBNAILS);
	return () =>
		page.evaluate('window.dispatchEvent(new Event("release-thumbnails"))');
}

async function holdRequest(page: Page, url: string) {
	let release = () => {};
	const released = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route(url, async (route) => {
		await released;
		await route.continue();
	});
	return release;
}

function sentRequests(page: Page) {
	const sent: string[] = [];
	page.on("request", (request) => {
		if (request.method() !== "GET") {
			sent.push(`${request.method()} ${request.url()}`);
		}
	});
	return sent;
}

test("turns page 2 of a two-page PDF into a 4096 px preview without sending the file (#479)", async ({
	page,
	isMobile,
}) => {
	const { projectId, unit } = await createUnit(page);
	const sent = sentRequests(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await expect(
		page.getByRole("heading", { level: 1, name: "Subir planta" }),
	).toBeVisible();
	await expect(page.getByRole("link", { name: "101" })).toBeVisible();

	await pickPlan(page, TWO_PAGE_PLAN);

	await expect(page.getByText("two-page-plan.pdf · 2 páginas")).toBeVisible();
	const pages = page.getByRole("list", { name: "Páginas do PDF" });
	await expect(
		pages.getByRole("button", { name: "Pavimento tipo Página 1" }),
	).toBeVisible();
	const second = pages.getByRole("button", { name: "Página 2 Sem título" });
	await second.click();
	await expect(second).toHaveAttribute("aria-pressed", "true");

	if (isMobile) {
		await page.getByRole("button", { name: "Continuar" }).click();
		await expect(
			page
				.getByRole("list", { name: "Passos" })
				.getByRole("listitem")
				.filter({ hasText: "Prévia" }),
		).toHaveAttribute("aria-current", "step");
	}

	const preview = page.getByRole("img", { name: "Prévia da página 2" });
	await expect(preview).toBeVisible();
	await expect
		.poll(() =>
			preview.evaluate((image) => ({
				width: image.naturalWidth,
				height: image.naturalHeight,
			})),
		)
		.toEqual(A4_PORTRAIT_AT_4096_PX);
	expect(sent).toEqual([]);
});

test("picks the page pressed while its thumbnail is still drawing (#479)", async ({
	page,
}) => {
	const releaseThumbnails = await holdThumbnails(page);
	const { projectId, unit } = await createUnit(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, TWO_PAGE_PLAN);

	const second = page
		.getByRole("list", { name: "Páginas do PDF" })
		.getByRole("button", { name: "Página 2 Sem título" });
	const drawing = await boxOf(second.locator("[data-slot=skeleton]"));
	await page.mouse.move(
		drawing.x + drawing.width / 2,
		drawing.y + drawing.height / 2,
	);
	await page.mouse.down();
	await releaseThumbnails();
	await expect(second.locator("img")).toBeVisible();
	await page.mouse.up();

	await expect(second).toHaveAttribute("aria-pressed", "true");
});

test("goes back to the unit pressed while its name is still loading (#479)", async ({
	page,
}) => {
	const { projectId, unit } = await createUnit(page);
	const releaseLocation = await holdRequest(
		page,
		`**/api/projects/${projectId}/locations/${unit}`,
	);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);

	const loading = await boxOf(
		page.getByRole("link").locator("[data-slot=skeleton]"),
	);
	await page.mouse.move(
		loading.x + loading.width / 2,
		loading.y + loading.height / 2,
	);
	await page.mouse.down();
	releaseLocation();
	await expect(page.getByRole("link", { name: "101" })).toBeVisible();
	await page.mouse.up();

	await expect(page).toHaveURL(`/projects/${projectId}/locations/${unit}`);
});

test("draws a black-and-white scan and a JPEG 2000 scan, whose images need pdf.js's decoders (#479)", async ({
	page,
	isMobile,
}) => {
	const { projectId, unit } = await createUnit(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, SCANNED_PLAN);

	await expect(page.getByText("scanned-plan.pdf · 2 páginas")).toBeVisible();
	const pages = page.getByRole("list", { name: "Páginas do PDF" });
	const thumbnails = pages.locator("img");
	await expect(thumbnails).toHaveCount(2);
	for (const thumbnail of await thumbnails.all()) {
		await expect
			.poll(() => inkShare(thumbnail))
			.toBeGreaterThan(SCAN_INK_SHARE_FLOOR);
	}

	await pages.getByRole("button", { name: "Página 1 Sem título" }).click();
	if (isMobile) await page.getByRole("button", { name: "Continuar" }).click();
	const preview = page.getByRole("img", { name: "Prévia da página 1" });
	await expect(preview).toBeVisible();
	await expect
		.poll(() => inkShare(preview))
		.toBeGreaterThan(SCAN_INK_SHARE_FLOOR);
});

test("keeps a portrait page and its zoom between the steps and the bottom bar on the phone (#479)", async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, "the desktop shows every step on one page");
	const { projectId, unit } = await createUnit(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, TWO_PAGE_PLAN);
	await page
		.getByRole("list", { name: "Páginas do PDF" })
		.getByRole("button", { name: "Página 2 Sem título" })
		.click();
	await page.getByRole("button", { name: "Continuar" }).click();

	const preview = page.getByRole("img", { name: "Prévia da página 2" });
	await expect
		.poll(() => preview.evaluate((image) => image.naturalHeight))
		.toBe(A4_PORTRAIT_AT_4096_PX.height);
	const steps = await boxOf(page.getByRole("list", { name: "Passos" }));
	const plan = await boxOf(preview);
	const zoomIn = await boxOf(page.getByRole("button", { name: "Aproximar" }));
	const bar = await boxOf(
		page.getByRole("button", { name: "Voltar" }).locator(".."),
	);
	expect(plan.y).toBeGreaterThanOrEqual(steps.y + steps.height);
	expect(plan.y + plan.height).toBeLessThanOrEqual(bar.y);
	expect(zoomIn.y + zoomIn.height).toBeLessThanOrEqual(bar.y);
});

test("crops page 2 to a box re-drawn from the PDF at 4096 px, and Página inteira undoes it (#481)", async ({
	page,
	isMobile,
}) => {
	const { projectId, unit } = await createUnit(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, TWO_PAGE_PLAN);
	await page
		.getByRole("list", { name: "Páginas do PDF" })
		.getByRole("button", { name: "Página 2 Sem título" })
		.click();
	if (isMobile) await page.getByRole("button", { name: "Continuar" }).click();
	const preview = page.getByRole("img", { name: "Prévia da página 2" });
	await expect.poll(() => naturalSize(preview)).toEqual(A4_PORTRAIT_AT_4096_PX);
	const cropButton = await boxOf(
		page.getByRole("button", { name: "Recortar" }),
	);
	const zoomIn = await boxOf(page.getByRole("button", { name: "Aproximar" }));
	expect(cropButton.x + cropButton.width).toBeLessThanOrEqual(zoomIn.x);

	await page.getByRole("button", { name: "Recortar" }).click();
	const hint = page.getByText("Arraste os cantos até a unidade");
	await expect(hint).toBeVisible();
	const plan = await boxOf(preview);
	const box = await boxOf(page.getByTestId("crop-box"));
	expect(box.x - plan.x).toBeCloseTo(plan.width * 0.1, 0);
	expect(box.y - plan.y).toBeCloseTo(plan.height * 0.1, 0);
	expect(box.width).toBeCloseTo(plan.width * 0.8, 0);
	expect(box.height).toBeCloseTo(plan.height * 0.8, 0);

	await dragTo(
		page,
		page.getByTestId("crop-corner-top-left"),
		plan.x - 10,
		plan.y - 10,
	);
	await expect(hint).toBeHidden();
	const bottomRight = page.getByTestId("crop-corner-bottom-right");
	const corner = await boxOf(bottomRight);
	await dragTo(
		page,
		bottomRight,
		corner.x + corner.width / 2,
		plan.y + plan.height + 10,
	);

	const cropped = page.getByRole("img", { name: "Recorte da página 2" });
	const widthShare = 0.9;
	const longSide = A4_PORTRAIT_AT_4096_PX.height;
	await expect
		.poll(() => naturalSize(cropped))
		.toEqual({
			width: Math.round(
				(A4_PORTRAIT_PT.width * widthShare * longSide) / A4_PORTRAIT_PT.height,
			),
			height: longSide,
		});

	await page.getByRole("button", { name: "Página inteira" }).click();
	await expect(cropped).toHaveCount(0);
	await expect(page.getByTestId("crop-box")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Recortar" })).toBeVisible();
});

test("crops a plan photo with its own pixels, and Imagem inteira undoes it (#481)", async ({
	page,
}) => {
	const { projectId, unit } = await createUnit(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, PLAN_PHOTO);
	const preview = page.getByRole("img", { name: "Prévia da imagem" });
	await expect.poll(() => naturalSize(preview)).toEqual(PLAN_PHOTO_PX);

	await page.getByRole("button", { name: "Recortar" }).click();
	const plan = await boxOf(preview);
	await dragTo(
		page,
		page.getByTestId("crop-corner-top-left"),
		plan.x - 10,
		plan.y - 10,
	);

	const cropped = page.getByRole("img", { name: "Recorte da imagem" });
	const share = 0.9;
	await expect
		.poll(() => naturalSize(cropped))
		.toEqual({
			width: Math.round(PLAN_PHOTO_PX.width * share),
			height: Math.round(PLAN_PHOTO_PX.height * share),
		});

	await page.getByRole("button", { name: "Imagem inteira" }).click();
	await expect(cropped).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Recortar" })).toBeVisible();
});

test("crops one unit out of the floor page, and the final image holds only that area (#481)", async ({
	page,
	isMobile,
}) => {
	const { projectId, unit } = await createUnit(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, TWO_PAGE_PLAN);
	await page
		.getByRole("list", { name: "Páginas do PDF" })
		.getByRole("button", { name: "Pavimento tipo Página 1" })
		.click();
	if (isMobile) await page.getByRole("button", { name: "Continuar" }).click();
	const preview = page.getByRole("img", { name: "Prévia da página 1" });
	await expect
		.poll(() => preview.evaluate((image) => image.naturalWidth))
		.toBe(4096);

	await page.getByRole("button", { name: "Recortar" }).click();
	const plan = await boxOf(preview);
	await dragTo(
		page,
		page.getByTestId("crop-corner-top-left"),
		plan.x + plan.width * 0.53,
		plan.y + plan.height * 0.15,
	);
	await dragTo(
		page,
		page.getByTestId("crop-corner-bottom-right"),
		plan.x + plan.width * 0.75,
		plan.y + plan.height * 0.58,
	);

	const cropped = page.getByRole("img", { name: "Recorte da página 1" });
	await expect
		.poll(() => cropped.evaluate((image) => image.naturalHeight))
		.toBe(4096);
	await cropped.evaluate((image) => image.decode());
	const area = await areaOf(page.getByTestId("crop-box"), preview);
	const final = await naturalSize(cropped);
	expect(final.width / final.height).toBeCloseTo(
		(area.width * plan.width) / (area.height * plan.height),
		1,
	);
	expect(await inkOverlap(cropped, preview, area)).toBeGreaterThan(
		SAME_AREA_INK_OVERLAP_FLOOR,
	);
});
