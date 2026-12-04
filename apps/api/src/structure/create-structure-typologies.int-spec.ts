import { randomUUID } from "node:crypto";
import {
	NO_UNITS_LEFT,
	type NewLocation,
	type NewTypology,
	PROJECT_DELIVERED,
	TYPOLOGY_ID_TAKEN,
	TYPOLOGY_NAME_TAKEN,
	TYPOLOGY_NOT_FOUND,
} from "@bluprint/shared";
import {
	admin,
	manager,
	assistant,
	newProject,
	entry,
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

describe("POST /api/projects/:id/structure with typologies", () => {
	const roomsOfA = ["Sala", "Cozinha", "Dormitório"];

	const aTower = () => entry(null, "tower", "Torre A");

	function floorWith(towerName = "Torre A") {
		const tower = entry(null, "tower", towerName);
		const floor = entry(tower.id, "floor", "1º andar");
		return { tower, floor };
	}

	it("creates the typologies with their rooms and gives each unit the rooms of its type", async () => {
		const projectId = await newProject(10);
		const typeA = typologyOf("Tipologia A", roomsOfA);
		const typeB = typologyOf("Tipologia B", ["Sala", "Banheiro"]);
		const { tower, floor } = floorWith();
		const unitA = unitOf(floor.id, "101", typeA.id);
		const unitB = unitOf(floor.id, "102", typeB.id, 1);

		const res = await createWith(
			manager,
			projectId,
			[typeA, typeB],
			[tower, floor, unitA, unitB],
		);

		expect(res.status).toBe(201);
		expect(res.body).toEqual({
			counts: { towers: 1, floors: 1, units: 2, commonAreas: 0 },
		});
		const detailA = await readLocation(projectId, unitA.id);
		expect(detailA.typology).toEqual({ id: typeA.id, name: "Tipologia A" });
		expect(detailA.rooms.map((room) => room.name)).toEqual(roomsOfA);
		expect(detailA.rooms.map((room) => room.typologyRoomId)).toEqual(
			typeA.rooms.map((room) => room.id),
		);
		expect(detailA.rooms.every((room) => !room.renamed)).toBe(true);
		expect(detailA.changes).toBe(0);
		const detailB = await readLocation(projectId, unitB.id);
		expect(detailB.rooms.map((room) => room.name)).toEqual([
			"Sala",
			"Banheiro",
		]);
		const listed = await readTypologies(projectId);
		expect(listed.find((type) => type.id === typeA.id)).toMatchObject({
			name: "Tipologia A",
			locationCount: 1,
			changedLocationCount: 0,
			rooms: typeA.rooms,
		});
		expect(listed.find((type) => type.id === typeB.id)).toMatchObject({
			name: "Tipologia B",
			locationCount: 1,
		});
	});

	it("leaves a unit without a typology with no typology and no rooms", async () => {
		const projectId = await newProject(10);
		const typeA = typologyOf("Tipologia A", roomsOfA);
		const { tower, floor } = floorWith();
		const bare = unitOf(floor.id, "101");

		const res = await createWith(
			manager,
			projectId,
			[typeA],
			[tower, floor, bare],
		);

		expect(res.status).toBe(201);
		const detail = await readLocation(projectId, bare.id);
		expect(detail.typology).toBeNull();
		expect(detail.rooms).toEqual([]);
		expect((await readTypologies(projectId))[0]!.locationCount).toBe(0);
	});

	it("creates a typology with no rooms", async () => {
		const projectId = await newProject(10);
		const empty = typologyOf("Tipologia A", []);
		const { tower, floor } = floorWith();
		const unit = unitOf(floor.id, "101", empty.id);

		const res = await createWith(
			manager,
			projectId,
			[empty],
			[tower, floor, unit],
		);

		expect(res.status).toBe(201);
		expect((await readLocation(projectId, unit.id)).rooms).toEqual([]);
	});

	it("answers the same and creates nothing when the request is sent again", async () => {
		const projectId = await newProject(10);
		const typeA = typologyOf("Tipologia A", roomsOfA);
		const { tower, floor } = floorWith();
		const unit = unitOf(floor.id, "101", typeA.id);
		const request: [NewTypology[], NewLocation[]] = [
			[typeA],
			[tower, floor, unit],
		];

		const first = await createWith(manager, projectId, ...request);
		const again = await createWith(manager, projectId, ...request);

		expect(again.status).toBe(201);
		expect(again.body).toEqual(first.body);
		expect(await readTypologies(projectId)).toHaveLength(1);
		expect((await readLocation(projectId, unit.id)).rooms).toHaveLength(3);
	});

	it("gives a unit of a later request the rooms of a typology that already exists", async () => {
		const projectId = await newProject(10);
		const typeA = typologyOf("Tipologia A", roomsOfA);
		const { tower, floor } = floorWith();
		await createWith(manager, projectId, [typeA], [tower, floor]);
		const unit = unitOf(floor.id, "101", typeA.id);

		const res = await createWith(manager, projectId, [], [unit]);

		expect(res.status).toBe(201);
		expect(
			(await readLocation(projectId, unit.id)).rooms.map((r) => r.name),
		).toEqual(roomsOfA);
	});

	it.each([
		["case", "tipologia a"],
		["accent", "TipologÍa A"],
		["repeated spaces", "Tipologia    A"],
		["the ends", "  Tipologia A "],
	])(
		"refuses a typology name that differs only by %s",
		async (_label, name) => {
			const projectId = await newProject(10);
			await createWith(
				manager,
				projectId,
				[typologyOf("Tipologia A", [])],
				[aTower()],
			);
			const { tower, floor } = floorWith("Torre B");

			const res = await createWith(
				manager,
				projectId,
				[typologyOf(name, ["Sala"])],
				[tower, floor, unitOf(floor.id, "101")],
			);

			expect(res.status).toBe(409);
			const problem = problemOf(res.body);
			expect(problem.code).toBe(TYPOLOGY_NAME_TAKEN);
			expect(problem.names).toEqual([name.trim()]);
			expect(await countLocations(projectId)).toBe(1);
			expect(await readTypologies(projectId)).toHaveLength(1);
		},
	);

	it("refuses two typologies of one request with the same name and creates nothing", async () => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();

		const res = await createWith(
			manager,
			projectId,
			[typologyOf("Tipologia A", ["Sala"]), typologyOf("tipologia a", [])],
			[tower, floor],
		);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(TYPOLOGY_NAME_TAKEN);
		expect(await countLocations(projectId)).toBe(0);
	});

	it("refuses accent variants of typology names in one request and creates nothing", async () => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();
		const res = await createWith(
			manager,
			projectId,
			[typologyOf("Tipologia Á", []), typologyOf("Tipologia A", [])],
			[tower, floor],
		);
		expect(res.status).toBe(409);
		expect(problemOf(res.body)).toMatchObject({
			code: TYPOLOGY_NAME_TAKEN,
			names: ["Tipologia A"],
		});
		expect(await countLocations(projectId)).toBe(0);
		expect(await readTypologies(projectId)).toHaveLength(0);
	});

	it("lets two projects each have their own typology of the same name", async () => {
		const first = await newProject(10);
		const second = await newProject(10);

		const a = await createWith(
			manager,
			first,
			[typologyOf("Tipologia A", [])],
			[aTower()],
		);
		const b = await createWith(
			manager,
			second,
			[typologyOf("Tipologia A", [])],
			[aTower()],
		);

		expect(a.status).toBe(201);
		expect(b.status).toBe(201);
	});

	it("refuses a unit that follows a typology the project does not have", async () => {
		const projectId = await newProject(10);
		const otherId = await newProject(10);
		const foreign = typologyOf("Tipologia A", ["Sala"]);
		const { tower, floor } = floorWith();
		await createWith(manager, otherId, [foreign], [tower, floor]);
		const mine = floorWith();

		const unknown = await createWith(
			manager,
			projectId,
			[],
			[mine.tower, mine.floor, unitOf(mine.floor.id, "101", randomUUID())],
		);
		const ofAnotherProject = await createWith(
			manager,
			projectId,
			[],
			[mine.tower, mine.floor, unitOf(mine.floor.id, "101", foreign.id)],
		);

		for (const res of [unknown, ofAnotherProject]) {
			expect(res.status).toBe(400);
			expect(problemOf(res.body).code).toBe(TYPOLOGY_NOT_FOUND);
		}
		expect(await countLocations(projectId)).toBe(0);
	});

	it("refuses a typology id or a room id that belongs to another project", async () => {
		const projectId = await newProject(10);
		const otherId = await newProject(10);
		const taken = typologyOf("Tipologia A", ["Sala"]);
		await createWith(manager, otherId, [taken], [aTower()]);

		const sameType = await createWith(
			manager,
			projectId,
			[{ ...typologyOf("Outra", []), id: taken.id }],
			[aTower()],
		);
		const sameRoom = await createWith(
			manager,
			projectId,
			[{ ...typologyOf("Outra", []), rooms: taken.rooms }],
			[aTower()],
		);

		for (const res of [sameType, sameRoom]) {
			expect(res.status).toBe(409);
			expect(problemOf(res.body).code).toBe(TYPOLOGY_ID_TAKEN);
		}
		expect(await readTypologies(projectId)).toEqual([]);
	});

	it("refuses a malformed typology request", async () => {
		const projectId = await newProject(10);
		const { tower, floor } = floorWith();
		const typeA = typologyOf("Tipologia A", ["Sala", "sala"]);

		const sameRoomTwice = await createWith(
			manager,
			projectId,
			[typeA],
			[tower, floor],
		);
		const onAFloor = await createWith(
			manager,
			projectId,
			[typologyOf("Tipologia B", [])],
			[tower, { ...floor, typologyId: randomUUID() }],
		);
		const sharedId = typologyOf("Tipologia C", []);
		const twoWithOneId = await createWith(
			manager,
			projectId,
			[sharedId, { ...sharedId, name: "Tipologia D" }],
			[tower, floor],
		);

		expect(validationErrorsOf(sameRoomTwice)).toEqual([
			refusedBy(
				"/body/typologies/0/rooms/1/name",
				"A typology lists the same room name twice.",
			),
		]);
		expect(validationErrorsOf(onAFloor)).toEqual([
			refusedBy(
				"/body/locations/1/typologyId",
				"Only a unit or a common area follows a typology.",
			),
		]);
		expect(validationErrorsOf(twoWithOneId)).toEqual([
			refusedBy(
				"/body/typologies/1/id",
				"Two typologies in the request share an id.",
			),
		]);
		expect(await countLocations(projectId)).toBe(0);
	});

	it("creates no typology when the units do not fit the reservation", async () => {
		const projectId = await newProject(1);
		const typeA = typologyOf("Tipologia A", ["Sala"]);
		const { tower, floor } = floorWith();

		const res = await createWith(
			manager,
			projectId,
			[typeA],
			[
				tower,
				floor,
				unitOf(floor.id, "101", typeA.id),
				unitOf(floor.id, "102", typeA.id, 1),
			],
		);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(NO_UNITS_LEFT);
		expect(await readTypologies(projectId)).toEqual([]);
	});

	it("lets the assistant send typologies and refuses a delivered project", async () => {
		const projectId = await newProject(10);
		const delivered = await newProject(10, "delivered");

		const ok = await createWith(
			assistant,
			projectId,
			[typologyOf("Tipologia A", [])],
			[aTower()],
		);
		const refused = await createWith(
			admin,
			delivered,
			[typologyOf("Tipologia A", [])],
			[aTower()],
		);

		expect(ok.status).toBe(201);
		expect(refused.status).toBe(409);
		expect(problemOf(refused.body).code).toBe(PROJECT_DELIVERED);
		expect(await readTypologies(delivered)).toEqual([]);
	});
});
