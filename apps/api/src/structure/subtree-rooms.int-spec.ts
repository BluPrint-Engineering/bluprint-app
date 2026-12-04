import { randomUUID } from "node:crypto";
import {
	disciplineListSchema,
	LOCATION_NOT_FOUND,
	type NewLocation,
	PROJECT_NOT_FOUND,
	subtreeRoomsSchema,
} from "@bluprint/shared";
import request from "supertest";
import { insertDefaultDisciplines } from "../disciplines/default-disciplines";
import {
	server,
	db,
	admin,
	manager,
	unlinked,
	outsider,
	newProject,
	entry,
	createWith,
	typologyOf,
	unitOf,
	problemOf,
	useCreateStructureWorld,
} from "../../test/create-structure-support";

useCreateStructureWorld();

describe("GET /api/projects/:id/locations/:locationId/subtree-rooms", () => {
	const subtreePath = (projectId: string, locationId: string) =>
		`/api/projects/${projectId}/locations/${locationId}/subtree-rooms`;

	async function buildTower() {
		const projectId = await newProject(10);
		const type = typologyOf("Tipologia A", ["Sala", "Cozinha"]);
		const tower = entry(null, "tower", "Torre A");
		const floor = entry(tower.id, "floor", "1º andar");
		const otherFloor = entry(tower.id, "floor", "2º andar", 1);
		const unit = {
			...unitOf(floor.id, "101", type.id),
			droppedRooms: [type.rooms[1]!.id],
			rooms: [
				{
					id: randomUUID(),
					name: "Sala",
					typologyRoomId: type.rooms[0]!.id,
				},
				{ id: randomUUID(), name: "Varanda" },
			],
		};
		const bare = unitOf(floor.id, "102", undefined, 1);
		const hall: NewLocation = {
			...entry(floor.id, "common_area", "Hall", 2),
			rooms: [{ id: randomUUID(), name: "Depósito" }],
		};
		const towerArea = entry(tower.id, "common_area", "Salão", 2);
		const upper = unitOf(otherFloor.id, "201", type.id);
		const res = await createWith(
			manager,
			projectId,
			[type],
			[tower, floor, otherFloor, unit, bare, hall, towerArea, upper],
		);
		expect(res.status).toBe(201);
		return {
			projectId,
			tower,
			floor,
			otherFloor,
			unit,
			bare,
			hall,
			towerArea,
			upper,
		};
	}

	it("lists the tower, its floors and every unit and common area below it with their rooms", async () => {
		const {
			projectId,
			tower,
			floor,
			otherFloor,
			unit,
			bare,
			hall,
			towerArea,
			upper,
		} = await buildTower();

		const res = await manager.agent.get(subtreePath(projectId, tower.id));

		expect(res.status).toBe(200);
		const { locations } = subtreeRoomsSchema.parse(res.body);
		expect(locations.map(({ id }) => id).sort()).toEqual(
			[
				tower.id,
				floor.id,
				otherFloor.id,
				unit.id,
				bare.id,
				hall.id,
				towerArea.id,
				upper.id,
			].sort(),
		);
		const found = locations.find(({ id }) => id === unit.id)!;
		expect(found.rooms.map(({ name }) => name)).toEqual(["Sala", "Varanda"]);
		expect(found.droppedRooms.map(({ name }) => name)).toEqual(["Cozinha"]);
		expect(locations.find(({ id }) => id === bare.id)).toEqual({
			id: bare.id,
			rooms: [],
			droppedRooms: [],
			disciplines: [],
		});
		expect(locations.find(({ id }) => id === floor.id)).toEqual({
			id: floor.id,
			rooms: [],
			droppedRooms: [],
			disciplines: [],
		});
		expect(
			locations.find(({ id }) => id === hall.id)!.rooms.map(({ name }) => name),
		).toEqual(["Depósito"]);
	});

	it("lists only what is below a floor, and a unit alone", async () => {
		const { projectId, floor, unit, bare, hall } = await buildTower();

		const ofFloor = await manager.agent.get(subtreePath(projectId, floor.id));
		const ofUnit = await manager.agent.get(subtreePath(projectId, unit.id));

		expect(
			subtreeRoomsSchema
				.parse(ofFloor.body)
				.locations.map(({ id }) => id)
				.sort(),
		).toEqual([floor.id, unit.id, bare.id, hall.id].sort());
		expect(
			subtreeRoomsSchema.parse(ofUnit.body).locations.map(({ id }) => id),
		).toEqual([unit.id]);
	});

	it("lists the exceptions stored at each location, tower and floor included", async () => {
		const { projectId, tower, floor, unit, bare, hall } = await buildTower();
		await insertDefaultDisciplines(db, projectId);
		const catalog = disciplineListSchema.parse(
			(await admin.agent.get(`/api/projects/${projectId}/disciplines`)).body,
		).items;
		const hidraulica = catalog.find(({ name }) => name === "Hidráulica")!.id;
		const eletrica = catalog.find(({ name }) => name === "Elétrica")!.id;
		const turn = async (
			locationId: string,
			disciplineId: string,
			applies: boolean,
		) =>
			expect(
				(
					await admin.agent
						.put(
							`/api/projects/${projectId}/locations/${locationId}/disciplines/${disciplineId}`,
						)
						.send({ applies })
				).status,
			).toBe(200);
		await turn(tower.id, eletrica, false);
		await turn(floor.id, hidraulica, false);
		await turn(unit.id, hidraulica, false);
		await turn(unit.id, eletrica, false);
		await turn(hall.id, eletrica, true);

		const res = await manager.agent.get(subtreePath(projectId, tower.id));

		const disciplinesOf = Object.fromEntries(
			subtreeRoomsSchema
				.parse(res.body)
				.locations.map(({ id, disciplines }) => [id, disciplines]),
		);
		expect(disciplinesOf[tower.id]).toEqual([
			{ disciplineId: eletrica, applies: false },
		]);
		expect(disciplinesOf[floor.id]).toEqual([
			{ disciplineId: hidraulica, applies: false },
		]);
		expect(disciplinesOf[unit.id]).toEqual([
			{ disciplineId: hidraulica, applies: false },
			{ disciplineId: eletrica, applies: false },
		]);
		expect(disciplinesOf[bare.id]).toEqual([]);
		expect(disciplinesOf[hall.id]).toEqual([]);
	});

	it("answers LOCATION_NOT_FOUND for a location of another project or none", async () => {
		const { tower } = await buildTower();
		const other = await newProject(10);

		const elsewhere = await manager.agent.get(subtreePath(other, tower.id));
		const missing = await manager.agent.get(subtreePath(other, randomUUID()));

		expect(elsewhere.status).toBe(404);
		expect(problemOf(elsewhere.body).code).toBe(LOCATION_NOT_FOUND);
		expect(missing.status).toBe(404);
		expect(problemOf(missing.body).code).toBe(LOCATION_NOT_FOUND);
	});

	it("answers PROJECT_NOT_FOUND to someone who cannot see the project, and 401 without a session", async () => {
		const { projectId, tower } = await buildTower();

		const unseen = await unlinked.agent.get(subtreePath(projectId, tower.id));
		const outside = await outsider.agent.get(subtreePath(projectId, tower.id));
		const anonymous = await request(server).get(
			subtreePath(projectId, tower.id),
		);

		expect(unseen.status).toBe(404);
		expect(problemOf(unseen.body).code).toBe(PROJECT_NOT_FOUND);
		expect(outside.status).toBe(404);
		expect(problemOf(outside.body).code).toBe(PROJECT_NOT_FOUND);
		expect(anonymous.status).toBe(401);
		expect(problemOf(anonymous.body).code).toBe("UNAUTHORIZED");
	});
});
