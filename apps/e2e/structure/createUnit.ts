import { randomUUID } from "node:crypto";
import { type APIRequestContext, expect } from "@playwright/test";

export interface Discipline {
	id: string;
	name: string;
	type: "general" | "base" | "extra";
}

export async function createUnit(request: APIRequestContext, name: string) {
	const projectId = randomUUID();
	const towerId = randomUUID();
	const floorId = randomUUID();
	const unitId = randomUUID();
	const base = `/api/projects/${projectId}`;
	await expect(
		await request.post("/api/projects", {
			data: { id: projectId, name: "Residencial Aroeira", units: 20 },
		}),
	).toBeOK();
	await expect(
		await request.post(`${base}/structure`, {
			data: {
				locations: [
					{
						id: towerId,
						parentId: null,
						type: "tower",
						name: "Torre A",
						position: 0,
					},
					{
						id: floorId,
						parentId: towerId,
						type: "floor",
						name: "9º andar",
						position: 0,
					},
					{ id: unitId, parentId: floorId, type: "unit", name, position: 0 },
				],
			},
		}),
	).toBeOK();
	const response = await request.get(`${base}/disciplines`);
	await expect(response).toBeOK();
	const { items }: { items: Discipline[] } = await response.json();
	const discipline = (type: Discipline["type"], disciplineName?: string) => {
		const found = items.find(
			(each) =>
				each.type === type &&
				(disciplineName === undefined || each.name === disciplineName),
		);
		if (!found) throw new Error(`The project has no ${disciplineName ?? type}`);
		return found;
	};
	return { projectId, towerId, unitId, discipline };
}
