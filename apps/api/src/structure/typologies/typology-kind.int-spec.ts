import { randomUUID } from "node:crypto";
import {
	type LocationDetail,
	locationDetailSchema,
	problemDetailsSchema,
	TYPOLOGY_IN_USE,
	TYPOLOGY_KIND_MISMATCH,
	type Typology,
	typologyListSchema,
	typologySchema,
	updateTypologyResultSchema,
} from "@bluprint/shared";
import { location } from "../location.entity";
import {
	db,
	admin,
	newProject,
	roomNames,
	useTypologyKindWorld,
} from "../../../test/typology-kind-support";

useTypologyKindWorld();

describe("a typology of the right kind, step by step", () => {
	let projectId: string;
	const ids = {
		tower: randomUUID(),
		floor2: randomUUID(),
		hallType: randomUUID(),
		circulacao: randomUUID(),
		elevadores: randomUUID(),
		hall: randomUUID(),
		unitType: randomUUID(),
		sala: randomUUID(),
		unit201: randomUUID(),
		lixeira: randomUUID(),
		escada: randomUUID(),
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
		const res = await admin.post(path("structure")).send({
			locations: [
				{ id: ids.tower, parentId: null, type: "tower", name: "Torre A" },
				{
					id: ids.floor2,
					parentId: ids.tower,
					type: "floor",
					name: "2º andar",
				},
			],
		});
		expect(res.status).toBe(201);
	});

	it("1. creates Hall padrão as a common-area typology", async () => {
		const res = await admin.post(path("typologies")).send({
			id: ids.hallType,
			name: "Hall padrão",
			locationType: "common_area",
			rooms: [
				{ id: ids.circulacao, name: "Circulação" },
				{ id: ids.elevadores, name: "Elevadores" },
			],
		});

		expect(res.status).toBe(201);
		expect(typologySchema.parse(res.body)).toEqual({
			id: ids.hallType,
			name: "Hall padrão",
			locationType: "common_area",
			version: 1,
			rooms: [
				{ id: ids.circulacao, name: "Circulação" },
				{ id: ids.elevadores, name: "Elevadores" },
			],
			locationCount: 0,
			changedLocationCount: 0,
		});
	});

	it("2. creates a Hall on the 2nd floor that is born with the rooms of Hall padrão", async () => {
		const res = await admin.post(path("structure")).send({
			locations: [
				{
					id: ids.hall,
					parentId: ids.floor2,
					type: "common_area",
					name: "Hall",
					typologyId: ids.hallType,
				},
			],
		});

		expect(res.status).toBe(201);
		const hall = await detailOf(ids.hall);
		expect(hall.typology).toEqual({ id: ids.hallType, name: "Hall padrão" });
		expect(roomNames(hall)).toEqual(["Circulação", "Elevadores"]);
		expect(hall.changes).toBe(0);
		expect(hall.droppedRooms).toEqual([]);
		expect(await typeOf(ids.hallType)).toMatchObject({
			locationCount: 1,
			changedLocationCount: 0,
		});
	});

	it("3. refuses unit 201 following Hall padrão", async () => {
		const res = await admin.post(path("structure")).send({
			locations: [
				{
					id: ids.unit201,
					parentId: ids.floor2,
					type: "unit",
					name: "201",
					typologyId: ids.hallType,
				},
			],
		});

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe(
			TYPOLOGY_KIND_MISMATCH,
		);
		expect((await admin.get(path(`locations/${ids.unit201}`))).status).toBe(
			404,
		);
	});

	it("4. refuses changing the Hall to Tipologia A, a unit typology", async () => {
		const created = await admin.post(path("typologies")).send({
			id: ids.unitType,
			name: "Tipologia A",
			locationType: "unit",
			rooms: [{ id: ids.sala, name: "Sala" }],
		});
		expect(created.status).toBe(201);

		const res = await admin
			.put(path(`locations/${ids.hall}/typology`))
			.send({ typologyId: ids.unitType });

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe(
			TYPOLOGY_KIND_MISMATCH,
		);
		const hall = await detailOf(ids.hall);
		expect(hall.typology).toEqual({ id: ids.hallType, name: "Hall padrão" });
		expect(roomNames(hall)).toEqual(["Circulação", "Elevadores"]);
	});

	it("5. renames Circulação to Corredor, adds Lixeira and removes Elevadores in the Hall", async () => {
		const before = await detailOf(ids.hall);
		const roomId = (name: string) =>
			before.rooms.find((room) => room.name === name)!.id;

		const renamed = await admin
			.patch(path(`rooms/${roomId("Circulação")}`))
			.send({ name: "Corredor" });
		const added = await admin
			.post(path(`locations/${ids.hall}/rooms`))
			.send({ id: ids.lixeira, name: "Lixeira" });
		const removed = await admin.delete(path(`rooms/${roomId("Elevadores")}`));

		expect([renamed.status, added.status, removed.status]).toEqual([
			200, 201, 200,
		]);
		const hall = await detailOf(ids.hall);
		expect(roomNames(hall)).toEqual(["Corredor", "Lixeira"]);
		expect(hall.droppedRooms).toEqual([
			{ typologyRoomId: ids.elevadores, name: "Elevadores" },
		]);
		expect(hall.changes).toBe(3);
		expect(await typeOf(ids.hallType)).toMatchObject({
			locationCount: 1,
			changedLocationCount: 1,
		});
	});

	it("6. renames Circulação to Passagem and adds Escada in the typology, and the Hall keeps its changes", async () => {
		const res = await admin.patch(path(`typologies/${ids.hallType}`)).send({
			version: (await typeOf(ids.hallType)).version,
			rooms: [
				{ id: ids.circulacao, name: "Passagem" },
				{ id: ids.elevadores, name: "Elevadores" },
				{ id: ids.escada, name: "Escada" },
			],
		});

		expect(res.status).toBe(200);
		const { typology, updatedLocationCount } = updateTypologyResultSchema.parse(
			res.body,
		);
		expect(typology.rooms.map(({ name }) => name)).toEqual([
			"Passagem",
			"Elevadores",
			"Escada",
		]);
		expect(updatedLocationCount).toBe(1);
		const hall = await detailOf(ids.hall);
		expect(roomNames(hall)).toEqual(["Corredor", "Escada", "Lixeira"]);
		expect(hall.droppedRooms).toEqual([
			{ typologyRoomId: ids.elevadores, name: "Elevadores" },
		]);
	});

	it("7. returns the Hall to Hall padrão: Passagem, Elevadores, Escada", async () => {
		const res = await admin.post(path(`locations/${ids.hall}/typology/reset`));

		expect(res.status).toBe(200);
		const hall = locationDetailSchema.parse(res.body);
		expect(roomNames(hall)).toEqual(["Passagem", "Elevadores", "Escada"]);
		expect(hall.droppedRooms).toEqual([]);
		expect(hall.changes).toBe(0);
	});

	it("8. refuses deleting Hall padrão while the Hall follows it", async () => {
		const res = await admin.delete(path(`typologies/${ids.hallType}`));

		expect(res.status).toBe(409);
		expect(problemDetailsSchema.parse(res.body).code).toBe(TYPOLOGY_IN_USE);
		expect((await typeOf(ids.hallType)).name).toBe("Hall padrão");
	});

	it("9. keeps Hall padrão a common-area typology when a PATCH tries to change its kind", async () => {
		const alone = await admin.patch(path(`typologies/${ids.hallType}`)).send({
			version: (await typeOf(ids.hallType)).version,
			locationType: "unit",
		});
		const withName = await admin
			.patch(path(`typologies/${ids.hallType}`))
			.send({
				version: (await typeOf(ids.hallType)).version,
				name: "Hall padrão",
				locationType: "unit",
			});

		expect(alone.status).toBe(400);
		expect(problemDetailsSchema.parse(alone.body).code).toBe(
			"VALIDATION_FAILED",
		);
		expect(withName.status).toBe(200);
		expect((await typeOf(ids.hallType)).locationType).toBe("common_area");
	});

	it("10. the database refuses a unit pointing at Hall padrão", async () => {
		const write = db.insert(location).values({
			projectId,
			parentId: ids.floor2,
			type: "unit",
			name: "202",
			position: 9,
			typologyId: ids.hallType,
		});

		await expect(write).rejects.toMatchObject({
			cause: { constraint: "location_typology_fk" },
		});
	});

	it("11. removes the Hall as it was before step 7 and puts it back following Hall padrão with its changes", async () => {
		const before = await detailOf(ids.hall);
		const roomId = (name: string) =>
			before.rooms.find((room) => room.name === name)!.id;
		await admin
			.patch(path(`rooms/${roomId("Passagem")}`))
			.send({ name: "Corredor" });
		await admin
			.post(path(`locations/${ids.hall}/rooms`))
			.send({ id: ids.lixeira, name: "Lixeira" });
		await admin.delete(path(`rooms/${roomId("Elevadores")}`));
		const removed = await detailOf(ids.hall);

		const deleted = await admin.delete(path(`locations/${ids.hall}`));
		const gone = await admin.get(path(`locations/${ids.hall}`));
		const undone = await admin.post(path("structure")).send({
			locations: [
				{
					id: removed.id,
					parentId: ids.floor2,
					type: "common_area",
					name: removed.name,
					position: removed.position,
					typologyId: ids.hallType,
					rooms: [
						{
							id: roomId("Passagem"),
							name: "Corredor",
							typologyRoomId: ids.circulacao,
							renamed: true,
						},
						{
							id: roomId("Escada"),
							name: "Escada",
							typologyRoomId: ids.escada,
						},
						{ id: ids.lixeira, name: "Lixeira" },
					],
					droppedRooms: [ids.elevadores],
				},
			],
		});

		expect([deleted.status, gone.status, undone.status]).toEqual([
			200, 404, 201,
		]);
		const hall = await detailOf(ids.hall);
		expect(hall.typology).toEqual({ id: ids.hallType, name: "Hall padrão" });
		expect(roomNames(hall)).toEqual(["Corredor", "Escada", "Lixeira"]);
		expect(hall.droppedRooms).toEqual([
			{ typologyRoomId: ids.elevadores, name: "Elevadores" },
		]);
		expect(hall.changes).toBe(3);
	});
});
