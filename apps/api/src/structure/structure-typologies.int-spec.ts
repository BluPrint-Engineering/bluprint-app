import {
	PROJECT_NOT_FOUND,
	problemDetailsSchema,
	typologyListSchema,
} from "@bluprint/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import { location } from "./location.entity";
import {
	anyId,
	server,
	db,
	admin,
	manager,
	assistant,
	unlinked,
	outsider,
	projectId,
	otherProjectId,
	emptyProjectId,
	outsiderProjectId,
	ninth,
	unit1001,
	typeA,
	typeB,
	otherProjectType,
	typologiesPath,
	useStructureWorld,
} from "../../test/structure-support";

useStructureWorld();

describe("GET /api/projects/:id/typologies", () => {
	test.each([
		["the admin", () => admin],
		["a manager of the project", () => manager],
		["an assistant of the project", () => assistant],
	])("%s reads the typologies with their rooms and units", async (_, who) => {
		const res = await who().agent.get(typologiesPath(projectId));

		expect(res.status).toBe(200);
		expect(typologyListSchema.parse(res.body)).toEqual({
			typologies: [
				{
					id: typeA,
					name: "Tipologia A",
					locationType: "unit",
					version: 1,
					rooms: [
						{ id: anyId, name: "Sala" },
						{ id: anyId, name: "Cozinha" },
						{ id: anyId, name: "Sacada" },
					],
					locationCount: 2,
					changedLocationCount: 1,
				},
				{
					id: typeB,
					name: "Tipologia B",
					locationType: "unit",
					version: 1,
					rooms: [
						{ id: anyId, name: "Sala" },
						{ id: anyId, name: "Suíte" },
					],
					locationCount: 0,
					changedLocationCount: 0,
				},
			],
		});
	});

	test("never lists the typologies of another project", async () => {
		const res = await manager.agent.get(typologiesPath(otherProjectId));

		expect(res.status).toBe(200);
		expect(typologyListSchema.parse(res.body).typologies).toEqual([
			{
				id: otherProjectType,
				name: "Tipologia A",
				locationType: "unit",
				version: 1,
				rooms: [{ id: anyId, name: "Sala" }],
				locationCount: 0,
				changedLocationCount: 0,
			},
		]);
	});

	test("a project without typologies answers an empty list", async () => {
		const res = await admin.agent.get(typologiesPath(emptyProjectId));

		expect(res.status).toBe(200);
		expect(typologyListSchema.parse(res.body)).toEqual({ typologies: [] });
	});

	test.each([
		["a manager without a membership on it", () => unlinked, () => projectId],
		["a person from another organization", () => outsider, () => projectId],
		["a project of another organization", () => admin, () => outsiderProjectId],
	])("answers PROJECT_NOT_FOUND to %s", async (_, who, id) => {
		const res = await who().agent.get(typologiesPath(id()));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("refuses an id that is not a UUID", async () => {
		const res = await admin.agent.get(typologiesPath("not-a-uuid"));

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
	});

	test("requires a session", async () => {
		const res = await request(server).get(typologiesPath(projectId));

		expect(res.status).toBe(401);
		expect(problemDetailsSchema.parse(res.body).code).toBe("UNAUTHORIZED");
	});
});

describe("typologies in the database", () => {
	test("refuses a unit of one project following the typology of another", async () => {
		await expect(
			db
				.update(location)
				.set({ typologyId: otherProjectType })
				.where(eq(location.id, unit1001)),
		).rejects.toThrow();
	});

	test("refuses a typology on anything but a unit", async () => {
		await expect(
			db
				.update(location)
				.set({ typologyId: typeA })
				.where(eq(location.id, ninth)),
		).rejects.toThrow();
	});
});
