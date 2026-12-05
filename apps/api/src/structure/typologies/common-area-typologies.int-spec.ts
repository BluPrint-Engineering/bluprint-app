import { randomUUID } from "node:crypto";
import {
	LOCATION_KIND_INVALID,
	type LocationDetail,
	locationDetailSchema,
	problemDetailsSchema,
	structureSchema,
	subtreeRoomsSchema,
	TYPOLOGY_KIND_MISMATCH,
	type Typology,
	typologyListSchema,
} from "@bluprint/shared";
import {
	admin,
	newProject,
	roomNames,
	useTypologyKindWorld,
} from "../../../test/typology-kind-support";

useTypologyKindWorld();

describe("common areas of the project, of a tower and of a floor", () => {
	let projectId: string;
	const ids = {
		tower: randomUUID(),
		floor: randomUUID(),
		salaoType: randomUUID(),
		pista: randomUUID(),
		copa: randomUUID(),
		corredorType: randomUUID(),
		circulacao: randomUUID(),
		ofProject: randomUUID(),
		ofTower: randomUUID(),
		ofFloor: randomUUID(),
		palco: randomUUID(),
	};

	const path = (rest: string) => `/api/projects/${projectId}/${rest}`;

	async function detailOf(locationId: string): Promise<LocationDetail> {
		const res = await admin.get(path(`locations/${locationId}`));
		return locationDetailSchema.parse(res.body);
	}

	async function typeOf(typologyId: string): Promise<Typology> {
		const res = await admin.get(path("typologies"));
		return typologyListSchema
			.parse(res.body)
			.typologies.find(({ id }) => id === typologyId)!;
	}

	beforeAll(async () => {
		projectId = await newProject();
		const area = (id: string, parentId: string | null, name: string) => ({
			id,
			parentId,
			type: "common_area",
			name,
			typologyId: ids.salaoType,
		});
		const res = await admin.post(path("structure")).send({
			typologies: [
				{
					id: ids.salaoType,
					name: "Salão de festas",
					locationType: "common_area",
					rooms: [
						{ id: ids.pista, name: "Pista" },
						{ id: ids.copa, name: "Copa" },
					],
				},
				{
					id: ids.corredorType,
					name: "Corredor",
					locationType: "common_area",
					rooms: [{ id: ids.circulacao, name: "Circulação" }],
				},
			],
			locations: [
				{ id: ids.tower, parentId: null, type: "tower", name: "Torre A" },
				{ id: ids.floor, parentId: ids.tower, type: "floor", name: "1º andar" },
				area(ids.ofProject, null, "Salão da obra"),
				area(ids.ofTower, ids.tower, "Salão da torre"),
				area(ids.ofFloor, ids.floor, "Salão do andar"),
			],
		});
		expect(res.status).toBe(201);
	});

	it("counts the common areas of the three levels as the typology's use", async () => {
		expect(await typeOf(ids.salaoType)).toMatchObject({
			locationType: "common_area",
			locationCount: 3,
			changedLocationCount: 0,
		});
		expect(await typeOf(ids.corredorType)).toMatchObject({
			locationCount: 0,
		});
	});

	it("lists each common area with its typology in the structure", async () => {
		const res = await admin.get(path("structure"));

		const structure = structureSchema.parse(res.body);
		const salao = { id: ids.salaoType, name: "Salão de festas" };
		expect(structure.commonAreas).toEqual([
			{ id: ids.ofProject, name: "Salão da obra", typology: salao },
		]);
		expect(structure.towers[0]!.commonAreas).toEqual([
			{ id: ids.ofTower, name: "Salão da torre", typology: salao },
		]);
		expect(structure.towers[0]!.floors[0]!.commonAreas).toEqual([
			{ id: ids.ofFloor, name: "Salão do andar", typology: salao },
		]);
	});

	it("reads what a copy of the tower needs from its common area: renamed, own and taken-out rooms", async () => {
		const before = await detailOf(ids.ofTower);
		const roomId = (name: string) =>
			before.rooms.find((room) => room.name === name)!.id;
		await admin.patch(path(`rooms/${roomId("Pista")}`)).send({ name: "Dança" });
		await admin
			.post(path(`locations/${ids.ofTower}/rooms`))
			.send({ id: ids.palco, name: "Palco" });
		await admin.delete(path(`rooms/${roomId("Copa")}`));

		const res = await admin.get(path(`locations/${ids.tower}/subtree-rooms`));

		const ofTower = subtreeRoomsSchema
			.parse(res.body)
			.locations.find(({ id }) => id === ids.ofTower)!;
		expect(ofTower.rooms).toEqual([
			{
				id: roomId("Pista"),
				name: "Dança",
				typologyRoomId: ids.pista,
				renamed: true,
			},
			{ id: ids.palco, name: "Palco", typologyRoomId: null, renamed: false },
		]);
		expect(ofTower.droppedRooms).toEqual([
			{ typologyRoomId: ids.copa, name: "Copa" },
		]);
		expect(await typeOf(ids.salaoType)).toMatchObject({
			locationCount: 3,
			changedLocationCount: 1,
		});
	});

	it("gives a taken-out room back to a common area", async () => {
		const res = await admin.delete(
			path(`locations/${ids.ofTower}/dropped-rooms/${ids.copa}`),
		);

		expect(res.status).toBe(200);
		const area = locationDetailSchema.parse(res.body);
		expect(roomNames(area)).toEqual(["Dança", "Copa", "Palco"]);
		expect(area.droppedRooms).toEqual([]);
	});

	it("starts a common area over on the rooms of another common-area typology", async () => {
		const res = await admin
			.put(path(`locations/${ids.ofTower}/typology`))
			.send({ typologyId: ids.corredorType });

		expect(res.status).toBe(200);
		const area = locationDetailSchema.parse(res.body);
		expect(area.typology).toEqual({ id: ids.corredorType, name: "Corredor" });
		expect(roomNames(area)).toEqual(["Circulação"]);
		expect(area.changes).toBe(0);
	});

	it("keeps the current rooms as the common area's own when it ends up without a typology", async () => {
		const res = await admin
			.put(path(`locations/${ids.ofFloor}/typology`))
			.send({ typologyId: null });

		expect(res.status).toBe(200);
		const area = locationDetailSchema.parse(res.body);
		expect(area.typology).toBeNull();
		expect(
			area.rooms.map(({ name, typologyRoomId }) => [name, typologyRoomId]),
		).toEqual([
			["Pista", null],
			["Copa", null],
		]);
		expect(await typeOf(ids.salaoType)).toMatchObject({ locationCount: 1 });
	});

	it("answers 400 validation for a location following a typology of another kind listed in the same request", async () => {
		const typologyId = randomUUID();
		const res = await admin.post(path("structure")).send({
			typologies: [
				{
					id: typologyId,
					name: "Tipologia A",
					locationType: "unit",
					rooms: [],
				},
			],
			locations: [
				{
					id: randomUUID(),
					parentId: ids.floor,
					type: "common_area",
					name: "Hall",
					typologyId,
				},
			],
		});

		expect(res.status).toBe(400);
		const problem = problemDetailsSchema.parse(res.body);
		expect(problem.code).toBe("VALIDATION_FAILED");
		expect(
			problem.errors?.map(({ pointer, detail }) => ({ pointer, detail })),
		).toEqual([
			{
				pointer: "/body/locations/0/typologyId",
				detail: "A location follows a typology of its own kind.",
			},
		]);
		expect((await typeOf(typologyId)) === undefined).toBe(true);
	});

	it("answers 400 TYPOLOGY_KIND_MISMATCH by the stored kind when a resent typology claims another", async () => {
		const res = await admin.post(path("structure")).send({
			typologies: [
				{
					id: ids.corredorType,
					name: "Corredor",
					locationType: "unit",
					rooms: [{ id: ids.circulacao, name: "Circulação" }],
				},
			],
			locations: [
				{
					id: randomUUID(),
					parentId: ids.floor,
					type: "unit",
					name: "101",
					typologyId: ids.corredorType,
				},
			],
		});

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe(
			TYPOLOGY_KIND_MISMATCH,
		);
		expect((await typeOf(ids.corredorType)).locationType).toBe("common_area");
	});

	it("refuses a tower or a floor following any typology", async () => {
		const res = await admin.post(path("structure")).send({
			locations: [
				{
					id: randomUUID(),
					parentId: ids.tower,
					type: "floor",
					name: "2º andar",
					typologyId: ids.corredorType,
				},
			],
		});
		const change = await admin
			.put(path(`locations/${ids.floor}/typology`))
			.send({ typologyId: ids.corredorType });

		expect(res.status).toBe(400);
		const problem = problemDetailsSchema.parse(res.body);
		expect(problem.code).toBe("VALIDATION_FAILED");
		expect(
			problem.errors?.map(({ pointer, detail }) => ({ pointer, detail })),
		).toEqual([
			{
				pointer: "/body/locations/0/typologyId",
				detail: "Only a unit or a common area follows a typology.",
			},
		]);
		expect(change.status).toBe(400);
		expect(problemDetailsSchema.parse(change.body).code).toBe(
			LOCATION_KIND_INVALID,
		);
	});
});
