import { expect, type Locator, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { createPin } from "../pins/createPin";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

async function tipOffset(
	drawing: Locator,
	marker: Locator,
	x: number,
	y: number,
) {
	const [plan, pin] = await Promise.all([
		drawing.boundingBox(),
		marker.boundingBox(),
	]);
	if (!plan || !pin) throw new Error("The plan or the pin is not on screen");
	return Math.hypot(
		pin.x + pin.width / 2 - (plan.x + x * plan.width),
		pin.y + pin.height - (plan.y + y * plan.height),
	);
}

test("opens a pin from the plan and the list, then saves a new title without moving it (#491)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	const plumbing = discipline("base", "Hidráulica");
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: plumbing.id,
		name: "Hidráulica 903",
	});
	await createPin(page.request, {
		projectId,
		planId: plan.id,
		title: "Registro do chuveiro pingando",
		description: "Goteira no registro",
		x: 0.42,
		y: 0.3,
	});

	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);
	const drawing = page.getByRole("img", { name: "Planta: Hidráulica 903" });
	await expect(drawing).toHaveJSProperty("complete", true);
	const onPlan = page.getByRole("region", { name: "Planta: Hidráulica 903" });
	const marker = onPlan.getByRole("img", { name: "Pin 1", exact: true });
	const markerBox = await marker.boundingBox();
	const planBox = await onPlan.boundingBox();
	if (!markerBox || !planBox) throw new Error("The pin is not on the plan");
	await onPlan.click({
		position: {
			x: markerBox.x - planBox.x + markerBox.width / 2,
			y: markerBox.y - planBox.y + markerBox.height / 2,
		},
	});

	const detail = page.getByRole("region", { name: "Pin 1" });
	await expect(detail.getByRole("heading", { name: "Pin 1" })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Pins" })).toHaveCount(0);
	await expect(
		onPlan.getByRole("img", { name: "Pin 1, selecionado" }),
	).toBeVisible();
	await expect(detail.getByText("Registro do chuveiro pingando")).toBeVisible();
	await expect(detail.getByText("Goteira no registro")).toBeVisible();
	const photo = detail.getByRole("img", { name: "Foto 1" });
	await expect(photo).toBeVisible();
	expect(await photo.evaluate((el) => el.closest("button, a"))).toBeNull();
	await expect(detail.getByText("Não se aplica")).toBeVisible();
	await expect(detail.getByText("Hidráulica", { exact: true })).toBeVisible();
	await expect(detail.getByText("Sem empresa")).toBeVisible();
	await expect(detail.getByText("Hidráulica 903")).toBeVisible();
	await expect(
		page.getByRole("button", { name: /Concluir|Reabrir|Excluir/ }),
	).toHaveCount(0);

	await page.getByRole("button", { name: "Pins" }).click();
	await page
		.getByRole("button", { name: /Registro do chuveiro pingando/ })
		.click();
	await expect(page.getByRole("heading", { name: "Pin 1" })).toBeVisible();

	await page.getByRole("button", { name: "Editar" }).click();
	await expect(
		page.getByRole("combobox", { name: /Disciplina|Posição/ }),
	).toHaveCount(0);
	await expect(
		page.getByRole("textbox", { name: /Disciplina|Posição/ }),
	).toHaveCount(0);
	await expect(page.getByText("Travada na planta")).toBeVisible();
	const title = page.getByRole("textbox", { name: "Título" });
	await title.fill("Registro trocado");
	await page.getByRole("button", { name: "Salvar" }).click();
	await expect(page.getByRole("heading", { name: "Pin 1" })).toBeVisible();
	await expect(page.getByText("Registro trocado")).toBeVisible();
	await expect
		.poll(() =>
			tipOffset(
				drawing,
				onPlan.getByRole("img", { name: "Pin 1, selecionado" }),
				0.42,
				0.3,
			),
		)
		.toBeLessThanOrEqual(1);

	await expect(
		page.getByRole("region", { name: "Pin 1" }).getByText("Hidráulica", {
			exact: true,
		}),
	).toBeVisible();
	await page.getByRole("button", { name: "Pins" }).click();
	await expect(
		page.getByRole("button", { name: /Registro trocado/ }),
	).toBeVisible();
});
