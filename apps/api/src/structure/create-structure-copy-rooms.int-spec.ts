import { randomUUID } from "node:crypto";
import {
	type NewLocation,
	type NewTypology,
	ROOM_ID_TAKEN,
	TYPOLOGY_ROOM_INVALID,
} from "@bluprint/shared";
import {
	manager,
	structurePath,
	newProject,
	entry,
	create,
	createWith,
	typologyOf,
	unitOf,
	readLocation,
	readTypologies,
	countLocations,
	problemOf,
	validationErrorsOf,
	refusedBy,
	useCreateStructureWorld,
} from "../../test/create-structure-support";

useCreateStructureWorld();

describe("POST /api/projects/:id/structure with the rooms of a copy", () => {
	const typeA = () => typologyOf("Tipologia A", ["Sala", "Cozinha", "Quarto"]);

	function floorWith() {
		const tower = entry(null, "tower", "Torre A");
		const floor = entry(tower.id, "floor", "1º andar");
		return { tower, floor };
	}

	const roomOf = (
		name: string,
		extra: { typologyRoomId?: string; renamed?: boolean } = {},
	) => ({ id: randomUUID(), name, ...extra });

	it("keeps the rooms a unit was given, the one renamed, the one only it has and the one it dropped", async () => {
		const projectId = await newProject(10);
		const type = typeA();
		const { tower, floor } = floorWith();
		const [sala, cozinha, quarto] = type.rooms;
		const copy: NewLocation = {
			...unitOf(floor.id, "101", type.id),
			rooms: [
				roomOf("Sala de estar", { typologyRoomId: sala!.id, renamed: true }),
				roomOf(cozinha!.name, { typologyRoomId: cozinha!.id }),
				roomOf("Varanda"),
			],
			droppedRooms: [quarto!.id],
		};

		const res = await createWith(
			manager,
			projectId,
			[type],
			[tower, floor, copy],
		);

		expect(res.status).toBe(201);
		const detail = await readLocation(projectId, copy.id);
		expect(detail.rooms).toEqual([
			expect.objectContaining({
				name: "Sala de estar",
				typologyRoomId: sala!.id,
				renamed: true,
			}),
			expect.objectContaining({
				name: "Cozinha",
				typologyRoomId: cozinha!.id,
				renamed: false,
			}),
			expect.objectContaining({
				name: "Varanda",
				typologyRoomId: null,
				renamed: false,
			}),
		]);
		expect(detail.droppedRooms).toEqual([
			{ typologyRoomId: quarto!.id, name: "Quarto" },
		]);
		expect(detail.changes).toBe(3);
	});

	it("gives a unit exactly the rooms of the request, in their order", async () => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();
		const unit: NewLocation = {
			...unitOf(floor.id, "101"),
			rooms: [roomOf("Sala"), roomOf("Cozinha")],
		};

		const res = await create(manager, projectId, [tower, floor, unit]);

		expect(res.status).toBe(201);
		const detail = await readLocation(projectId, unit.id);
		expect(detail.rooms).toEqual(
			unit.rooms!.map(({ id, name }) => ({
				id,
				name,
				typologyRoomId: null,
				renamed: false,
			})),
		);
	});

	it("keeps a unit that took out every room of its typology", async () => {
		const projectId = await newProject(10);
		const type = typeA();
		const { tower, floor } = floorWith();
		const copy: NewLocation = {
			...unitOf(floor.id, "101", type.id),
			rooms: [],
			droppedRooms: type.rooms.map((room) => room.id),
		};

		const res = await createWith(
			manager,
			projectId,
			[type],
			[tower, floor, copy],
		);

		expect(res.status).toBe(201);
		const detail = await readLocation(projectId, copy.id);
		expect(detail.rooms).toEqual([]);
		expect(detail.droppedRooms).toHaveLength(3);
	});

	it.each([
		[
			"leave out the rooms of its typology",
			(): Partial<NewLocation> => ({ rooms: [] }),
		],
		[
			"take out one room of its typology and leave out the others",
			(type: NewTypology): Partial<NewLocation> => ({
				rooms: [roomOf("Varanda")],
				droppedRooms: [type.rooms[0]!.id],
			}),
		],
		[
			"carry another name for a room of its typology not renamed",
			(type: NewTypology): Partial<NewLocation> => ({
				rooms: type.rooms.map((room, at) =>
					roomOf(at === 0 ? "Sala de estar" : room.name, {
						typologyRoomId: room.id,
					}),
				),
			}),
		],
	])(
		"refuses a unit whose rooms %s and creates nothing",
		async (_label, roomsFor) => {
			const projectId = await newProject(10);
			const type = typeA();
			const { tower, floor } = floorWith();
			const copy: NewLocation = {
				...unitOf(floor.id, "101", type.id),
				...roomsFor(type),
			};

			const res = await createWith(
				manager,
				projectId,
				[type],
				[tower, floor, copy],
			);

			expect(res.status).toBe(400);
			expect(problemOf(res.body).code).toBe(TYPOLOGY_ROOM_INVALID);
			expect(await countLocations(projectId)).toBe(0);
		},
	);

	it("refuses a unit whose rooms leave out a room its typology already had", async () => {
		const projectId = await newProject(10);
		const type = typeA();
		const { tower, floor } = floorWith();
		await createWith(manager, projectId, [type], [tower, floor]);
		const copy: NewLocation = {
			...unitOf(floor.id, "101", type.id),
			rooms: type.rooms
				.slice(1)
				.map((room) => roomOf(room.name, { typologyRoomId: room.id })),
		};

		const res = await createWith(manager, projectId, [], [copy]);

		expect(res.status).toBe(400);
		expect(problemOf(res.body).code).toBe(TYPOLOGY_ROOM_INVALID);
		expect(await countLocations(projectId)).toBe(2);
	});

	it("gives a common area the rooms it was given", async () => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();
		const hall: NewLocation = {
			...entry(floor.id, "common_area", "Salão de festas"),
			rooms: [roomOf("Cozinha"), roomOf("Banheiro")],
		};

		const res = await create(manager, projectId, [tower, floor, hall]);

		expect(res.status).toBe(201);
		const detail = await readLocation(projectId, hall.id);
		expect(detail.rooms.map((room) => room.name)).toEqual([
			"Cozinha",
			"Banheiro",
		]);
	});

	it("creates the rooms once when the request is sent again", async () => {
		const projectId = await newProject(10);
		const type = typeA();
		const { tower, floor } = floorWith();
		const [sala, ...kept] = type.rooms;
		const copy: NewLocation = {
			...unitOf(floor.id, "101", type.id),
			rooms: [
				...kept.map((room) => roomOf(room.name, { typologyRoomId: room.id })),
				roomOf("Varanda"),
			],
			droppedRooms: [sala!.id],
		};
		const locations = [tower, floor, copy];
		await createWith(manager, projectId, [type], locations);

		const again = await createWith(manager, projectId, [type], locations);

		expect(again.status).toBe(201);
		const detail = await readLocation(projectId, copy.id);
		expect(detail.rooms.map((room) => room.name)).toEqual([
			"Cozinha",
			"Quarto",
			"Varanda",
		]);
		expect(detail.droppedRooms).toHaveLength(1);
	});

	it("takes a copy with more than 30 units under one floor", async () => {
		const projectId = await newProject(100);
		const { tower, floor } = floorWith();
		const units = Array.from({ length: 31 }, (_, i) =>
			unitOf(floor.id, `1${String(i + 1).padStart(2, "0")}`, undefined, i),
		);

		const res = await manager.agent
			.post(structurePath(projectId))
			.send({ locations: [tower, floor, ...units], copy: true });

		expect(res.status).toBe(201);
		expect(await countLocations(projectId)).toBe(33);
	});

	it("takes a copy of a location with more than 200 rooms and refuses one that is not a copy", async () => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();
		const garage = (name: string): NewLocation => ({
			...entry(floor.id, "common_area", name),
			rooms: Array.from({ length: 201 }, (_, i) => roomOf(`Vaga ${i + 1}`)),
		});
		const refused = garage("Garagem");
		const copied = garage("Garagem 2");

		const plain = await create(manager, projectId, [tower, floor, refused]);
		const copy = await manager.agent
			.post(structurePath(projectId))
			.send({ locations: [tower, floor, copied], copy: true });

		expect(validationErrorsOf(plain)).toEqual([
			refusedBy(
				"/body/locations/2/rooms",
				"A location takes at most 200 rooms per request.",
			),
		]);
		expect(copy.status).toBe(201);
		expect((await readLocation(projectId, copied.id)).rooms).toHaveLength(201);
	});

	it("refuses a room that belongs to another typology and creates nothing", async () => {
		const projectId = await newProject(10);
		const type = typeA();
		const other = typologyOf("Tipologia B", ["Banheiro"]);
		const { tower, floor } = floorWith();
		const copy: NewLocation = {
			...unitOf(floor.id, "101", type.id),
			rooms: [roomOf("Banheiro", { typologyRoomId: other.rooms[0]!.id })],
		};

		const res = await createWith(
			manager,
			projectId,
			[type, other],
			[tower, floor, copy],
		);

		expect(res.status).toBe(400);
		expect(problemOf(res.body).code).toBe(TYPOLOGY_ROOM_INVALID);
		expect(await countLocations(projectId)).toBe(0);
		expect(await readTypologies(projectId)).toEqual([]);
	});

	it("refuses a dropped room that does not exist", async () => {
		const projectId = await newProject(10);
		const type = typeA();
		const { tower, floor } = floorWith();
		const copy: NewLocation = {
			...unitOf(floor.id, "101", type.id),
			rooms: [],
			droppedRooms: [randomUUID()],
		};

		const res = await createWith(
			manager,
			projectId,
			[type],
			[tower, floor, copy],
		);

		expect(res.status).toBe(400);
		expect(problemOf(res.body).code).toBe(TYPOLOGY_ROOM_INVALID);
	});

	it("refuses a room of the typology that is both kept and taken out", async () => {
		const projectId = await newProject(10);
		const type = typeA();
		const { tower, floor } = floorWith();
		const [sala, ...kept] = type.rooms;
		const copy: NewLocation = {
			...unitOf(floor.id, "101", type.id),
			rooms: [sala!, ...kept].map((room) =>
				roomOf(room.name, { typologyRoomId: room.id }),
			),
			droppedRooms: [sala!.id],
		};

		const res = await createWith(
			manager,
			projectId,
			[type],
			[tower, floor, copy],
		);

		expect(validationErrorsOf(res)).toEqual([
			refusedBy(
				"/body/locations/2/rooms/0/typologyRoomId",
				"A room of the typology is either kept or taken out, once.",
			),
		]);
		expect(await countLocations(projectId)).toBe(0);
	});

	it("refuses a room id already used by another location", async () => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();
		const first: NewLocation = {
			...entry(floor.id, "common_area", "Hall"),
			rooms: [roomOf("Cozinha")],
		};
		await create(manager, projectId, [tower, floor, first]);
		const second: NewLocation = {
			...entry(floor.id, "common_area", "Salão", 1),
			rooms: [{ id: first.rooms![0]!.id, name: "Cozinha" }],
		};

		const res = await create(manager, projectId, [second]);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(ROOM_ID_TAKEN);
		expect(await countLocations(projectId)).toBe(3);
	});

	it.each([
		[
			"rooms on a floor",
			(floorId: string): NewLocation => ({
				...entry(null, "floor", "2º andar"),
				parentId: floorId,
				rooms: [{ id: randomUUID(), name: "Sala" }],
			}),
			[
				refusedBy(
					"/body/locations/2/rooms",
					"Only a unit or a common area holds rooms.",
				),
			],
		],
		[
			"rooms of a typology on a unit without one",
			(floorId: string): NewLocation => ({
				...unitOf(floorId, "101"),
				rooms: [
					{ id: randomUUID(), name: "Sala", typologyRoomId: randomUUID() },
				],
			}),
			[
				refusedBy(
					"/body/locations/2/rooms/0/typologyRoomId",
					"A room that follows the typology needs a location that follows one.",
				),
			],
		],
		[
			"dropped rooms on a unit that does not list its rooms",
			(floorId: string): NewLocation => ({
				...unitOf(floorId, "101"),
				droppedRooms: [],
			}),
			[
				refusedBy(
					"/body/locations/2/droppedRooms",
					"Only a location that follows a typology takes rooms out.",
				),
				refusedBy(
					"/body/locations/2/droppedRooms",
					"A location lists the rooms it took out only with its rooms.",
				),
			],
		],
		[
			"dropped rooms on a common area",
			(floorId: string): NewLocation => ({
				...entry(floorId, "common_area", "Hall"),
				droppedRooms: [randomUUID()],
			}),
			[
				refusedBy(
					"/body/locations/2/droppedRooms",
					"Only a location that follows a typology takes rooms out.",
				),
				refusedBy(
					"/body/locations/2/droppedRooms",
					"A location lists the rooms it took out only with its rooms.",
				),
			],
		],
		[
			"the same room name twice",
			(floorId: string): NewLocation => ({
				...entry(floorId, "common_area", "Hall"),
				rooms: [
					{ id: randomUUID(), name: "Sala" },
					{ id: randomUUID(), name: " sala " },
				],
			}),
			[
				refusedBy(
					"/body/locations/2/rooms/1/name",
					"A location lists the same room name twice.",
				),
			],
		],
		[
			"a renamed room that is not of a typology",
			(floorId: string): NewLocation => ({
				...entry(floorId, "common_area", "Hall"),
				rooms: [{ id: randomUUID(), name: "Sala", renamed: true }],
			}),
			[
				refusedBy(
					"/body/locations/2/rooms/0/typologyRoomId",
					"A room that follows the typology needs a location that follows one.",
				),
			],
		],
	])("refuses %s", async (_label, build, refusals) => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();

		const res = await create(manager, projectId, [
			tower,
			floor,
			build(floor.id),
		]);

		expect(validationErrorsOf(res)).toEqual(refusals);
		expect(await countLocations(projectId)).toBe(0);
	});
});
