import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { locationDiscipline, project, projectUse } from "../../db/schema";
import {
	db,
	admin,
	manager,
	assistant,
	outsider,
	createSite,
	createDiscipline,
	disciplineIdOf,
	readDisciplines,
	toggle,
	useLocationDisciplinesWorld,
} from "../../../test/location-disciplines-support";

useLocationDisciplinesWorld();

describe("PUT /api/projects/:id/locations/:locationId/disciplines/:disciplineId", () => {
	test("answers the location's list after the change", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const eletrica = await disciplineIdOf(site.projectId, "Elétrica");

		const res = await toggle(admin, site, site.u201, hidraulica, false);

		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			disciplines: [
				{ id: hidraulica, name: "Hidráulica", applies: false },
				{ id: eletrica, name: "Elétrica", applies: true },
			],
		});
	});

	test("answers the same when the request is repeated", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");

		const first = await toggle(admin, site, site.u201, hidraulica, false);
		const second = await toggle(admin, site, site.u201, hidraulica, false);

		expect(second.status).toBe(200);
		expect(second.body).toEqual(first.body);
		expect(
			await db
				.select()
				.from(locationDiscipline)
				.where(eq(locationDiscipline.locationId, site.u201)),
		).toHaveLength(1);
	});

	test("refuses General with DISCIPLINE_IS_GENERAL and writes nothing", async () => {
		const site = await createSite();
		const geral = await disciplineIdOf(site.projectId, "Geral");

		for (const applies of [false, true]) {
			const res = await toggle(admin, site, site.u201, geral, applies);
			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({ code: "DISCIPLINE_IS_GENERAL" });
		}
		expect(
			await db
				.select()
				.from(locationDiscipline)
				.where(eq(locationDiscipline.projectId, site.projectId)),
		).toEqual([]);
	});

	test("answers 404 DISCIPLINE_NOT_FOUND for a discipline that does not exist", async () => {
		const site = await createSite();

		const res = await toggle(admin, site, site.u201, randomUUID(), false);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "DISCIPLINE_NOT_FOUND" });
	});

	test("answers 404 DISCIPLINE_NOT_FOUND for a discipline of another project", async () => {
		const site = await createSite();
		const other = await createSite();
		const foreign = await disciplineIdOf(other.projectId, "Hidráulica");

		const res = await toggle(admin, site, site.u201, foreign, false);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "DISCIPLINE_NOT_FOUND" });
		expect(
			await db
				.select()
				.from(locationDiscipline)
				.where(eq(locationDiscipline.disciplineId, foreign)),
		).toEqual([]);
	});

	test("answers 404 LOCATION_NOT_FOUND for a location that does not exist or sits in another project", async () => {
		const site = await createSite();
		const other = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");

		for (const locationId of [randomUUID(), other.u201]) {
			const res = await toggle(admin, site, locationId, hidraulica, false);
			expect(res.status).toBe(404);
			expect(res.body).toMatchObject({ code: "LOCATION_NOT_FOUND" });
		}
	});

	test("answers 404 PROJECT_NOT_FOUND to someone who cannot see the project", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");

		const res = await toggle(outsider, site, site.u201, hidraulica, false);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
	});

	test.each([[undefined], ["false"], [null], [0]])(
		"answers 400 for applies %j",
		async (applies) => {
			const site = await createSite();
			const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");

			const res = await toggle(admin, site, site.u201, hidraulica, applies);

			expect(res.status).toBe(400);
			expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
		},
	);

	test("lets a manager and an assistant turn a discipline off and on", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");

		for (const who of [manager, assistant]) {
			const off = await toggle(who, site, site.u201, hidraulica, false);
			expect(off.status).toBe(200);
			expect(
				(await readDisciplines(site.projectId, site.u201, who))[0]!.applies,
			).toBe(false);
			expect(
				(await toggle(who, site, site.u201, hidraulica, true)).status,
			).toBe(200);
		}
	});

	test("refuses every change on a delivered project with PROJECT_DELIVERED", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		await db
			.update(project)
			.set({ status: "delivered" })
			.where(eq(project.id, site.projectId));

		for (const who of [admin, manager, assistant]) {
			const res = await toggle(who, site, site.u201, hidraulica, false);
			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		}
		expect((await readDisciplines(site.projectId, site.u201))[0]!.applies).toBe(
			true,
		);
	});

	test("moves the project's last activity and my recent use, and stays still when refused", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const geral = await disciplineIdOf(site.projectId, "Geral");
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
		await toggle(admin, site, site.u201, hidraulica, false);
		expect(await activity()).toBeGreaterThan(before.getTime());
		expect(await used()).toBeGreaterThan(before.getTime());

		await reset();
		await toggle(admin, site, site.u201, geral, false);
		expect(await activity()).toBe(before.getTime());
		expect(await used()).toBe(before.getTime());
	});
});

describe("what each location reads", () => {
	test("stores an exception only where the request differs from the default", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const stored = () =>
			db
				.select()
				.from(locationDiscipline)
				.where(eq(locationDiscipline.projectId, site.projectId));

		await toggle(admin, site, site.u201, hidraulica, true);
		expect(await stored()).toEqual([]);

		await toggle(admin, site, site.u201, hidraulica, false);
		expect(await stored()).toEqual([
			{
				locationId: site.u201,
				disciplineId: hidraulica,
				projectId: site.projectId,
				applies: false,
			},
		]);

		await toggle(admin, site, site.u201, hidraulica, true);
		expect(await stored()).toEqual([]);
	});

	test("turning on a discipline off by default and off again leaves no exception", async () => {
		const site = await createSite();
		const piscina = await createDiscipline(site, "Piscina", false);
		const stored = () =>
			db
				.select()
				.from(locationDiscipline)
				.where(
					and(
						eq(locationDiscipline.locationId, site.u201),
						eq(locationDiscipline.disciplineId, piscina),
					),
				);

		await toggle(admin, site, site.u201, piscina, true);
		expect(await stored()).toEqual([
			{
				locationId: site.u201,
				disciplineId: piscina,
				projectId: site.projectId,
				applies: true,
			},
		]);

		await toggle(admin, site, site.u201, piscina, false);
		expect(await stored()).toEqual([]);
	});
});
