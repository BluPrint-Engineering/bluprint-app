import { randomUUID } from "node:crypto";
import {
	TYPOLOGY_CHANGED,
	type Typology,
	updateTypologyResultSchema,
} from "@bluprint/shared";
import { Person } from "../../../test/auth-support";
import {
	manager,
	assistant,
	World,
	world,
	path,
	roomNames,
	detailOf,
	typeOf,
	roomsOf,
	problemOf,
	useTypologiesWorld,
} from "../../../test/typologies-support";

useTypologiesWorld();

describe("TYPOLOGY_CHANGED", () => {
	const send = (
		w: World,
		typologyId: string,
		body: object,
		as: Person = manager,
	) => as.agent.patch(path(w, `typologies/${typologyId}`)).send(body);

	const namesOf = (type: Typology) => type.rooms.map(({ name }) => name);

	it("refuses an edit on a stale version and changes no typology or unit", async () => {
		const w = await world();
		const opened = await typeOf(w, w.typeB);
		expect(opened.version).toBe(1);
		const lavabo = randomUUID();

		const ana = await send(w, w.typeB, {
			version: 1,
			rooms: [...roomsOf(opened), { id: lavabo, name: "Lavabo" }],
		});
		const bruno = await send(
			w,
			w.typeB,
			{ version: 1, rooms: [{ id: w.rooms.suite, name: "Suíte" }] },
			assistant,
		);

		expect(ana.status).toBe(200);
		expect(updateTypologyResultSchema.parse(ana.body).typology.version).toBe(2);
		expect(bruno.status).toBe(409);
		expect(problemOf(bruno).code).toBe(TYPOLOGY_CHANGED);
		const current = await typeOf(w, w.typeB);
		expect(namesOf(current)).toEqual(["Suíte", "Lavabo"]);
		expect(current.version).toBe(2);
		expect(roomNames(await detailOf(w, w.typeBUnit))).toEqual([
			"Suíte",
			"Lavabo",
		]);
	});

	it("lets the same person write over it after reading the new version", async () => {
		const w = await world();
		const opened = await typeOf(w, w.typeB);
		await send(w, w.typeB, {
			version: 1,
			rooms: [...roomsOf(opened), { id: randomUUID(), name: "Lavabo" }],
		});

		const again = await send(
			w,
			w.typeB,
			{ version: 2, rooms: [{ id: w.rooms.suite, name: "Suíte" }] },
			assistant,
		);

		expect(again.status).toBe(200);
		const current = await typeOf(w, w.typeB);
		expect(namesOf(current)).toEqual(["Suíte"]);
		expect(current.version).toBe(3);
		expect(roomNames(await detailOf(w, w.typeBUnit))).toEqual(["Suíte"]);
	});

	it("refuses a save of rooms after another person renamed the typology", async () => {
		const w = await world();
		const opened = await typeOf(w, w.typeB);

		const rename = await send(w, w.typeB, { version: 1, name: "Tipologia Z" });
		const stale = await send(
			w,
			w.typeB,
			{
				version: 1,
				rooms: [...roomsOf(opened), { id: randomUUID(), name: "Lavabo" }],
			},
			assistant,
		);

		expect(rename.status).toBe(200);
		expect(stale.status).toBe(409);
		expect(problemOf(stale).code).toBe(TYPOLOGY_CHANGED);
		expect(namesOf(await typeOf(w, w.typeB))).toEqual(["Suíte"]);
	});

	it("refuses a rename on a stale version", async () => {
		const w = await world();
		const opened = await typeOf(w, w.typeB);
		await send(w, w.typeB, {
			version: 1,
			rooms: [...roomsOf(opened), { id: randomUUID(), name: "Lavabo" }],
		});

		const stale = await send(
			w,
			w.typeB,
			{ version: 1, name: "Tipologia Y" },
			assistant,
		);

		expect(stale.status).toBe(409);
		expect(problemOf(stale).code).toBe(TYPOLOGY_CHANGED);
		expect((await typeOf(w, w.typeB)).name).toBe("Tipologia B");
	});

	it("raises the version on a rename and on a change of rooms, and only then", async () => {
		const w = await world();
		const opened = await typeOf(w, w.typeB);

		const renamed = await send(w, w.typeB, { version: 1, name: "Tipologia Z" });
		const same = await send(w, w.typeB, {
			version: 2,
			name: "Tipologia Z",
			rooms: roomsOf(opened),
		});
		const changed = await send(w, w.typeB, {
			version: 2,
			rooms: [{ id: w.rooms.suite, name: "Suite master" }],
		});

		expect(
			updateTypologyResultSchema.parse(renamed.body).typology.version,
		).toBe(2);
		expect(updateTypologyResultSchema.parse(same.body).typology.version).toBe(
			2,
		);
		expect(
			updateTypologyResultSchema.parse(changed.body).typology.version,
		).toBe(3);
	});

	it("lets exactly one of two saves of the same version through", async () => {
		const w = await world();
		const opened = await typeOf(w, w.typeB);

		const results = await Promise.all(
			["Lavabo", "Varanda"].map((name) =>
				send(w, w.typeB, {
					version: 1,
					rooms: [...roomsOf(opened), { id: randomUUID(), name }],
				}),
			),
		);

		expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
		const current = await typeOf(w, w.typeB);
		expect(current.version).toBe(2);
		expect(current.rooms).toHaveLength(2);
	});

	it("answers 400 for a body without a version", async () => {
		const w = await world();

		const res = await send(w, w.typeB, { name: "Tipologia Z" });

		expect(res.status).toBe(400);
		expect(problemOf(res).code).toBe("VALIDATION_FAILED");
		expect((await typeOf(w, w.typeB)).name).toBe("Tipologia B");
	});
});
