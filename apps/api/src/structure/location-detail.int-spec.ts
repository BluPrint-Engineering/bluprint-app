import { randomUUID } from "node:crypto";
import {
	LOCATION_NOT_FOUND,
	PROJECT_NOT_FOUND,
	locationDetailSchema,
	problemDetailsSchema,
} from "@bluprint/shared";
import {
	anyId,
	admin,
	manager,
	assistant,
	unlinked,
	outsider,
	projectId,
	towerA,
	ground,
	ninth,
	unit901,
	unit902,
	unit1001,
	typeA,
	guarita,
	salao,
	hall,
	otherProjectTower,
	locationPath,
	useStructureWorld,
} from "../../test/structure-support";

useStructureWorld();

describe("GET /api/projects/:id/locations/:locationId", () => {
	test("a floor lists its ancestors and its units and common areas in stored order", async () => {
		const res = await manager.agent.get(locationPath(projectId, ninth));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toEqual({
			id: ninth,
			type: "floor",
			name: "9º andar",
			position: 1,
			ancestors: [{ id: towerA, type: "tower", name: "Torre A" }],
			children: [
				{ id: unit901, type: "unit", name: "901" },
				{ id: anyId, type: "unit", name: "902" },
				{ id: hall, type: "common_area", name: "Hall" },
			],
			typology: null,
			changes: 0,
			rooms: [],
			droppedRooms: [],
			disciplines: [],
		});
	});

	test("a unit lists its floor and tower from the highest down, and has no children", async () => {
		const res = await assistant.agent.get(locationPath(projectId, unit902));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toMatchObject({
			id: unit902,
			type: "unit",
			name: "902",
			ancestors: [
				{ id: towerA, type: "tower", name: "Torre A" },
				{ id: ninth, type: "floor", name: "9º andar" },
			],
			children: [],
		});
	});

	test("a unit on its typology lists the rooms of the type in the type's order and no changes", async () => {
		const res = await manager.agent.get(locationPath(projectId, unit902));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toMatchObject({
			typology: { id: typeA, name: "Tipologia A" },
			changes: 0,
			rooms: [
				{ id: anyId, name: "Sala", typologyRoomId: anyId, renamed: false },
				{ id: anyId, name: "Cozinha", typologyRoomId: anyId, renamed: false },
				{ id: anyId, name: "Sacada", typologyRoomId: anyId, renamed: false },
			],
			droppedRooms: [],
		});
	});

	test("a unit with changes counts each recorded one: a room only it has, a dropped room and a renamed room", async () => {
		const res = await admin.agent.get(locationPath(projectId, unit901));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toMatchObject({
			typology: { id: typeA, name: "Tipologia A" },
			changes: 3,
			rooms: [
				{ name: "Sala", typologyRoomId: anyId, renamed: false },
				{ name: "Copa", typologyRoomId: anyId, renamed: true },
				{ name: "Home office", typologyRoomId: null, renamed: false },
			],
			droppedRooms: [{ typologyRoomId: anyId, name: "Sacada" }],
		});
	});

	test("a unit without a typology lists its rooms as its own and has no changes", async () => {
		const res = await admin.agent.get(locationPath(projectId, unit1001));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toMatchObject({
			typology: null,
			changes: 0,
			rooms: [{ name: "Quarto", typologyRoomId: null, renamed: false }],
			droppedRooms: [],
		});
	});

	test("a common area lists its rooms and has no typology", async () => {
		const res = await manager.agent.get(locationPath(projectId, salao));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toMatchObject({
			type: "common_area",
			typology: null,
			changes: 0,
			rooms: [
				{ name: "Cozinha", typologyRoomId: null },
				{ name: "Banheiro", typologyRoomId: null },
			],
			droppedRooms: [],
		});
	});

	test("a tower lists its floors and common areas and has no ancestors", async () => {
		const res = await admin.agent.get(locationPath(projectId, towerA));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toMatchObject({
			type: "tower",
			ancestors: [],
			children: [
				{ id: ground, type: "floor", name: "Térreo" },
				{ id: ninth, type: "floor", name: "9º andar" },
				{ id: anyId, type: "floor", name: "10º andar" },
				{ id: salao, type: "common_area", name: "Salão de festas" },
			],
		});
	});

	test("a common area of the project has no ancestors", async () => {
		const res = await admin.agent.get(locationPath(projectId, guarita));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body)).toMatchObject({
			type: "common_area",
			name: "Guarita",
			ancestors: [],
			children: [],
		});
	});

	test("answers LOCATION_NOT_FOUND to a location that does not exist", async () => {
		const res = await admin.agent.get(locationPath(projectId, randomUUID()));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(LOCATION_NOT_FOUND);
	});

	test("answers LOCATION_NOT_FOUND to a location of another project, even one the caller sees", async () => {
		const res = await manager.agent.get(
			locationPath(projectId, otherProjectTower),
		);

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(LOCATION_NOT_FOUND);
	});

	test.each([
		["a manager without a membership on it", () => unlinked],
		["a person from another organization", () => outsider],
	])("answers PROJECT_NOT_FOUND to %s", async (_, who) => {
		const res = await who().agent.get(locationPath(projectId, ninth));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("refuses a location id that is not a UUID", async () => {
		const res = await admin.agent.get(locationPath(projectId, "not-a-uuid"));

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
	});
});
