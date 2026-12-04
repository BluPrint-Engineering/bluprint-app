import { and, eq } from "drizzle-orm";
import { project, projectUse } from "../../db/schema";
import {
	Table,
	db,
	admin,
	createSite,
	addUnit,
	createDiscipline,
	disciplineIdOf,
	untouched,
	readTable,
	changed,
	apply,
	exceptionCount,
	FLOOR_UNITS,
	TOWER_A_PLACES,
	useDisciplineBatchesWorld,
} from "../../../test/discipline-batches-support";

useDisciplineBatchesWorld();

describe("POST /api/projects/:id/discipline-batches", () => {
	test("walks the hostile sequence, reading every location before and after each step", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const eletrica = await disciplineIdOf(site.projectId, "Elétrica");
		const pintura = await createDiscipline(site, "Pintura", true);
		const start = untouched(site, ["Pintura"]);
		expect(await readTable(site)).toEqual(start);

		await createDiscipline(site, "Gesso", true);
		const withGesso = untouched(site, ["Pintura", "Gesso"]);
		expect(await readTable(site)).toEqual(withGesso);

		const floorBatch = await apply(admin, site.projectId, {
			target: { type: "floor", locationId: site.ids["2º andar"] },
			on: [eletrica],
			off: [hidraulica, pintura],
		});
		expect(floorBatch.status).toBe(200);
		expect(floorBatch.body).toEqual({ locations: 4 });
		const afterFloor = changed(withGesso, FLOOR_UNITS, {
			Hidráulica: false,
			Elétrica: true,
			Pintura: false,
		});
		const floorRead = await readTable(site);
		expect(floorRead).toEqual(afterFloor);
		expect(floorRead["2º andar"]).toEqual({
			Hidráulica: true,
			Elétrica: true,
			Pintura: false,
			Gesso: false,
		});

		await addUnit(site, "2º andar", "204");
		const secondFloorBatch = await apply(admin, site.projectId, {
			target: { type: "floor", locationId: site.ids["2º andar"] },
			on: [eletrica],
			off: [hidraulica, pintura],
		});
		expect(secondFloorBatch.body).toEqual({ locations: 5 });
		const afterNewUnit: Table = {
			...afterFloor,
			"204": {
				Hidráulica: false,
				Elétrica: true,
				Pintura: false,
				Gesso: true,
			},
		};
		expect(await readTable(site)).toEqual(afterNewUnit);

		const towerBatch = await apply(admin, site.projectId, {
			target: { type: "tower", locationId: site.ids["Torre A"] },
			on: [pintura],
			off: [eletrica],
		});
		expect(towerBatch.status).toBe(200);
		expect(towerBatch.body).toEqual({ locations: 7 });
		const afterTower = changed(afterNewUnit, [...TOWER_A_PLACES, "204"], {
			Elétrica: false,
			Pintura: true,
		});
		const towerRead = await readTable(site);
		expect(towerRead).toEqual(afterTower);
		expect(towerRead["Garagem"]).toEqual({
			Hidráulica: true,
			Elétrica: true,
			Pintura: true,
			Gesso: true,
		});
	});

	test("leaves a discipline the batch does not name as it was in every location", async () => {
		const site = await createSite();
		const pintura = await createDiscipline(site, "Pintura", true);
		const gesso = await createDiscipline(site, "Gesso", false);
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		await apply(admin, site.projectId, {
			target: { type: "locations", locationIds: [site.ids["201"]] },
			on: [gesso],
			off: [pintura],
		});
		const before = await readTable(site);
		expect(before["201"]).toEqual({
			Hidráulica: true,
			Elétrica: true,
			Pintura: false,
			Gesso: true,
		});

		const res = await apply(admin, site.projectId, {
			target: { type: "tower", locationId: site.ids["Torre A"] },
			on: [],
			off: [hidraulica],
		});

		expect(res.status).toBe(200);
		expect(await readTable(site)).toEqual(
			changed(before, TOWER_A_PLACES, { Hidráulica: false }),
		);
	});

	test("changes exactly the chosen locations, a common area of the project included", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const before = untouched(site, []);

		const res = await apply(admin, site.projectId, {
			target: {
				type: "locations",
				locationIds: [site.ids["201"], site.ids["Hall"], site.ids["Garagem"]],
			},
			off: [hidraulica],
			on: [],
		});

		expect(res.body).toEqual({ locations: 3 });
		expect(await readTable(site)).toEqual(
			changed(before, ["201", "Hall", "Garagem"], { Hidráulica: false }),
		);
	});

	test("stores an exception only when it differs from the default and deletes it when it matches", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const pintura = await createDiscipline(site, "Pintura", false);
		const target = { type: "floor", locationId: site.ids["2º andar"] };

		await apply(admin, site.projectId, {
			target,
			off: [hidraulica],
			on: [pintura],
		});
		expect(await exceptionCount(site.projectId)).toBe(8);

		await apply(admin, site.projectId, {
			target,
			on: [hidraulica],
			off: [pintura],
		});
		expect(await exceptionCount(site.projectId)).toBe(0);
	});

	test("answers the same and changes nothing when the batch is sent again", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const body = {
			target: { type: "tower", locationId: site.ids["Torre A"] },
			off: [hidraulica],
			on: [],
		};
		const first = await apply(admin, site.projectId, body);
		const table = await readTable(site);
		const count = await exceptionCount(site.projectId);

		const second = await apply(admin, site.projectId, body);

		expect(second.status).toBe(200);
		expect(second.body).toEqual(first.body);
		expect(await readTable(site)).toEqual(table);
		expect(await exceptionCount(site.projectId)).toBe(count);
	});

	test("answers 0 and changes nothing for a floor or a tower with nothing under it", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const before = await readTable(site);

		for (const target of [
			{ type: "floor", locationId: site.ids["Vazio"] },
			{ type: "tower", locationId: site.ids["Torre C"] },
		]) {
			const res = await apply(admin, site.projectId, {
				target,
				off: [hidraulica],
				on: [],
			});
			expect(res.status).toBe(200);
			expect(res.body).toEqual({ locations: 0 });
		}
		expect(await readTable(site)).toEqual(before);
	});

	test("moves the project's last activity and my recent use, and stays still when refused", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const geral = await disciplineIdOf(site.projectId, "Geral");
		const target = { type: "floor", locationId: site.ids["2º andar"] };
		const before = new Date("2026-01-01T00:00:00Z");
		const reset = async () => {
			await db
				.update(project)
				.set({ lastActivityAt: before })
				.where(eq(project.id, site.projectId));
			await db
				.update(projectUse)
				.set({ lastUsedAt: before })
				.where(eq(projectUse.projectId, site.projectId));
		};
		const activity = async () =>
			(
				await db
					.select({ at: project.lastActivityAt })
					.from(project)
					.where(eq(project.id, site.projectId))
			)[0]!.at.getTime();
		const used = async () =>
			(
				await db
					.select({ at: projectUse.lastUsedAt })
					.from(projectUse)
					.where(
						and(
							eq(projectUse.projectId, site.projectId),
							eq(projectUse.userId, admin.userId),
						),
					)
			)[0]!.at.getTime();

		await reset();
		await apply(admin, site.projectId, { target, off: [hidraulica], on: [] });
		expect(await activity()).toBeGreaterThan(before.getTime());
		expect(await used()).toBeGreaterThan(before.getTime());

		await reset();
		await apply(admin, site.projectId, { target, off: [geral], on: [] });
		expect(await activity()).toBe(before.getTime());
		expect(await used()).toBe(before.getTime());
	});
});
