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
test.skip(
	({ isMobile }) => !isMobile,
	"only the phone lays the toast across the bottom",
);

const PROJECT_MENU = "Ações de Carla Mendes em Residencial Jardins";
const ACTIVE_TOAST =
	'[data-sonner-toast][data-mounted="true"][data-visible="true"][data-removed="false"]';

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

function topmostOverActiveToastWithToastHitTestable(
	target: Locator,
	toastText: string,
) {
	return target.evaluate(
		(element, { selector, text }) => {
			const { ownerDocument } = element;
			const toast = [...ownerDocument.querySelectorAll(selector)].find((each) =>
				each.textContent?.includes(text),
			);
			if (!toast) return "no active toast";
			const area = toast.getBoundingClientRect();
			const box = element.getBoundingClientRect();
			const x = box.x + box.width / 2;
			const y = box.y + box.height / 2;
			const inside =
				x > area.left && x < area.right && y > area.top && y < area.bottom;
			if (!inside) return "target center outside the toast";
			const probe = ownerDocument.createElement("style");
			probe.textContent =
				"[data-sonner-toast] { pointer-events: auto !important; }";
			ownerDocument.head.append(probe);
			const hit = ownerDocument.elementFromPoint(x, y);
			probe.remove();
			if (hit && toast.contains(hit)) return "toast";
			return hit && element.contains(hit) ? "target" : "something else";
		},
		{ selector: ACTIVE_TOAST, text: toastText },
	);
}

function seenAtItsCenterWithoutProbe(toast: Locator) {
	return toast.evaluate((element) => {
		const { ownerDocument } = element;
		const box = element.getBoundingClientRect();
		const hit = ownerDocument.elementFromPoint(
			box.x + box.width / 2,
			box.y + box.height / 2,
		);
		const opacity =
			ownerDocument.defaultView?.getComputedStyle(element).opacity;
		return hit !== null && element.contains(hit) && opacity === "1";
	});
}

async function endScreenJustBelowProjectMenu(page: Page) {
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
	await page.setViewportSize({
		width: screen.width,
		height: Math.ceil(trigger.y + trigger.height + menu.height + 24),
	});
}

test("a menu opened while a toast is up is drawn over the toast", async ({
	page,
}) => {
	await openPersonOnAProject(page);
	await endScreenJustBelowProjectMenu(page);

	await page
		.getByRole("radiogroup", { name: "Papel padrão" })
		.getByRole("radio", { name: "Assistente" })
		.click();
	const roleSaved = "Papel padrão de Carla: Assistente";
	await expect(page.getByText(roleSaved)).toBeVisible();
	await page.getByRole("button", { name: PROJECT_MENU }).click();
	const lastItem = page
		.getByRole("menu", { name: PROJECT_MENU })
		.getByRole("menuitem", { name: "Remover da obra" });

	await expect
		.poll(() => topmostOverActiveToastWithToastHitTestable(lastItem, roleSaved))
		.toBe("target");
});

test("a confirmation drawer opened while a toast is up is drawn over the toast, which shows again once the drawer closes", async ({
	page,
}) => {
	await openPersonOnAProject(page);
	await page.getByRole("button", { name: PROJECT_MENU }).click();
	await page
		.getByRole("menu", { name: PROJECT_MENU })
		.getByRole("menuitemradio", { name: "Assistente" })
		.click();
	const roleChanged = "Carla agora é Assistente em Residencial Jardins";
	await expect(page.getByText(roleChanged)).toBeVisible();
	await page.getByRole("button", { name: "Remover da construtora" }).click();
	const removal = page.getByRole("alertdialog", {
		name: "Remover Carla Mendes da construtora?",
	});
	const cancel = removal.getByRole("button", { name: "Cancelar" });

	await expect
		.poll(() => topmostOverActiveToastWithToastHitTestable(cancel, roleChanged))
		.toBe("target");

	await cancel.click();
	await expect(removal).toHaveCount(0);
	const toast = page.locator(ACTIVE_TOAST).filter({ hasText: roleChanged });
	await expect.poll(() => seenAtItsCenterWithoutProbe(toast)).toBe(true);
});
