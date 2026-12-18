import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { addPerson, createOrganization, signInAs } from "../accounts";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

const PROJECT_MENU = "Ações de Carla Mendes em Residencial Jardins";

async function openPersonOnAProject(page: Page) {
	const { organizationId, admin } = await createOrganization();
	const carla = await addPerson(organizationId, {
		name: "Carla Mendes",
		role: "manager",
	});
	await signInAs(page, admin);
	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Residencial Jardins", units: 10 },
	});
	expect(created.ok()).toBe(true);
	const joined = await page.request.put(
		`/api/projects/${projectId}/team/${carla.userId}`,
		{ data: { role: "manager" } },
	);
	expect(joined.ok()).toBe(true);
	await page.goto(`/people/${carla.userId}`);
	await expect(
		page.getByRole("heading", { level: 1, name: "Carla Mendes" }),
	).toBeVisible();
}

async function centerOnToast(page: Page, toastText: string, target: Locator) {
	const toast = await page
		.locator("[data-sonner-toast]")
		.filter({ hasText: toastText })
		.boundingBox();
	const box = await target.boundingBox();
	if (!toast || !box) return false;
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	return (
		x > toast.x &&
		x < toast.x + toast.width &&
		y > toast.y &&
		y < toast.y + toast.height
	);
}

// While a drawer or a menu is open, Radix sets pointer-events: none on <body>
// and the toast inherits it, so hit testing skips the toast whatever its paint
// order. The probe makes the toast hit-testable, so elementFromPoint names
// what is drawn on top.
function drawnOnTop(target: Locator) {
	return target.evaluate((element) => {
		const { ownerDocument } = element;
		const probe = ownerDocument.createElement("style");
		probe.textContent =
			"[data-sonner-toast] { pointer-events: auto !important; }";
		ownerDocument.head.append(probe);
		const { x, y, width, height } = element.getBoundingClientRect();
		const hit = ownerDocument.elementFromPoint(x + width / 2, y + height / 2);
		probe.remove();
		return hit !== null && element.contains(hit);
	});
}

async function expectDrawnOverToast(
	page: Page,
	toastText: string,
	target: Locator,
) {
	await expect.poll(() => centerOnToast(page, toastText, target)).toBe(true);
	expect(await drawnOnTop(target)).toBe(true);
}

async function endScreenUnderProjectMenu(page: Page) {
	const opener = page.getByRole("button", { name: PROJECT_MENU });
	await opener.click();
	const menu = await page
		.getByRole("menu", { name: PROJECT_MENU })
		.boundingBox();
	const trigger = await opener.boundingBox();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("menu")).toHaveCount(0);
	const screen = page.viewportSize();
	if (!menu || !trigger || !screen) throw new Error("the menu did not open");
	// The menu opens under its trigger, so its last item reaches the toast only
	// when the screen ends just below it, whatever the page above measures.
	await page.setViewportSize({
		width: screen.width,
		height: Math.ceil(trigger.y + trigger.height + menu.height + 24),
	});
}

test("an open toast stays under a menu and a confirmation drawer", async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, "only the phone lays the toast across the bottom");
	await openPersonOnAProject(page);
	await endScreenUnderProjectMenu(page);

	await page
		.getByRole("radiogroup", { name: "Papel padrão" })
		.getByRole("radio", { name: "Assistente" })
		.click();
	const roleSaved = "Papel padrão de Carla: Assistente";
	await expect(page.getByText(roleSaved)).toBeVisible();
	await page.getByRole("button", { name: PROJECT_MENU }).click();
	const menu = page.getByRole("menu", { name: PROJECT_MENU });
	await expectDrawnOverToast(
		page,
		roleSaved,
		menu.getByRole("menuitem", { name: "Remover da obra" }),
	);

	await menu.getByRole("menuitemradio", { name: "Assistente" }).click();
	const roleChanged = "Carla agora é Assistente em Residencial Jardins";
	await expect(page.getByText(roleChanged)).toBeVisible();
	await page.getByRole("button", { name: "Remover da construtora" }).click();
	const removal = page.getByRole("alertdialog", {
		name: "Remover Carla Mendes da construtora?",
	});
	const cancel = removal.getByRole("button", { name: "Cancelar" });
	await expectDrawnOverToast(page, roleChanged, cancel);

	await cancel.click();
	await expect(removal).toHaveCount(0);
	expect(
		await drawnOnTop(
			page.locator("[data-sonner-toast]").filter({ hasText: roleChanged }),
		),
	).toBe(true);
});
