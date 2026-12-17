import { randomUUID } from "node:crypto";
import { expect, type Locator, type Page } from "@playwright/test";
import { createOrganization, signInAs } from "./accounts";

export async function createUnit(page: Page) {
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

export async function boxOf(locator: Locator) {
	const box = await locator.boundingBox();
	if (!box) throw new Error(`${locator} has no box`);
	return box;
}
