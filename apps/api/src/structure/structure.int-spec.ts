import { randomUUID } from "node:crypto";
import {
	PROJECT_NOT_FOUND,
	problemDetailsSchema,
	structureSchema,
} from "@bluprint/shared";
import request from "supertest";
import {
	anyId,
	server,
	admin,
	manager,
	assistant,
	unlinked,
	outsider,
	projectId,
	emptyProjectId,
	outsiderProjectId,
	towerA,
	towerB,
	ground,
	ninth,
	unit901,
	unit902,
	unit1001,
	typeA,
	guarita,
	salao,
	hall,
	structurePath,
	useStructureWorld,
} from "../../test/structure-support";

useStructureWorld();

describe("GET /api/projects/:id/structure", () => {
	test.each([
		["the admin", () => admin],
		["a manager of the project", () => manager],
		["an assistant of the project", () => assistant],
	])("%s reads the whole structure in stored order", async (_, who) => {
		const res = await who().agent.get(structurePath(projectId));

		expect(res.status).toBe(200);
		expect(structureSchema.parse(res.body)).toEqual({
			towers: [
				{
					id: towerA,
					name: "Torre A",
					floors: [
						{
							id: ground,
							name: "Térreo",
							position: 0,
							units: [],
							commonAreas: [
								{ id: anyId, name: "Hall de entrada", typology: null },
							],
						},
						{
							id: ninth,
							name: "9º andar",
							position: 1,
							units: [
								{
									id: unit901,
									name: "901",
									typology: { id: typeA, name: "Tipologia A" },
									changes: 3,
								},
								{
									id: unit902,
									name: "902",
									typology: { id: typeA, name: "Tipologia A" },
									changes: 0,
								},
							],
							commonAreas: [{ id: hall, name: "Hall", typology: null }],
						},
						{
							id: anyId,
							name: "10º andar",
							position: 2,
							units: [
								{ id: unit1001, name: "1001", typology: null, changes: 0 },
							],
							commonAreas: [],
						},
					],
					commonAreas: [{ id: salao, name: "Salão de festas", typology: null }],
				},
				{ id: towerB, name: "Torre B", floors: [], commonAreas: [] },
			],
			commonAreas: [{ id: guarita, name: "Guarita", typology: null }],
			counts: { towers: 2, floors: 3, units: 3, commonAreas: 4 },
		});
	});

	test("a project without structure answers an empty one", async () => {
		const res = await admin.agent.get(structurePath(emptyProjectId));

		expect(res.status).toBe(200);
		expect(structureSchema.parse(res.body)).toEqual({
			towers: [],
			commonAreas: [],
			counts: { towers: 0, floors: 0, units: 0, commonAreas: 0 },
		});
	});

	test.each([
		["a manager without a membership on it", () => unlinked, () => projectId],
		["a person from another organization", () => outsider, () => projectId],
		["a project of another organization", () => admin, () => outsiderProjectId],
	])("answers PROJECT_NOT_FOUND to %s", async (_, who, id) => {
		const res = await who().agent.get(structurePath(id()));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("answers PROJECT_NOT_FOUND to a project that does not exist", async () => {
		const res = await admin.agent.get(structurePath(randomUUID()));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("refuses an id that is not a UUID", async () => {
		const res = await admin.agent.get(structurePath("not-a-uuid"));

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
	});

	test("requires a session", async () => {
		const res = await request(server).get(structurePath(projectId));

		expect(res.status).toBe(401);
		expect(problemDetailsSchema.parse(res.body).code).toBe("UNAUTHORIZED");
	});
});
