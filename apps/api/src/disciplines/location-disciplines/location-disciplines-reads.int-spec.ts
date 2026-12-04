import { and, eq } from "drizzle-orm";
import { locationDiscipline } from "../../db/schema";
import {
	db,
	admin,
	createSite,
	addUnit,
	createDiscipline,
	disciplineIdOf,
	readDisciplines,
	readTable,
	toggle,
	BASE_ONLY,
	useLocationDisciplinesWorld,
} from "../../../test/location-disciplines-support";

useLocationDisciplinesWorld();

describe("what each location reads", () => {
	test("a fresh project reads Hidráulica and Elétrica on in all five locations and never General", async () => {
		const site = await createSite();

		expect(await readTable(site)).toEqual({
			"Torre A": BASE_ONLY,
			"2º andar": BASE_ONLY,
			"201": BASE_ONLY,
			"202": BASE_ONLY,
			Hall: BASE_ONLY,
		});
	});

	test("lists the disciplines in the order of the catalog, General left out", async () => {
		const site = await createSite();
		await createDiscipline(site, "Pintura", true);
		await createDiscipline(site, "Gesso", true);

		const listed = await readDisciplines(site.projectId, site.u201);

		expect(listed).toEqual([
			{
				id: await disciplineIdOf(site.projectId, "Hidráulica"),
				name: "Hidráulica",
				applies: true,
			},
			{
				id: await disciplineIdOf(site.projectId, "Elétrica"),
				name: "Elétrica",
				applies: true,
			},
			{
				id: await disciplineIdOf(site.projectId, "Pintura"),
				name: "Pintura",
				applies: true,
			},
			{
				id: await disciplineIdOf(site.projectId, "Gesso"),
				name: "Gesso",
				applies: true,
			},
		]);
	});

	test("walks the hostile sequence, checking every location after every step", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");

		expect(await readTable(site)).toEqual({
			"Torre A": BASE_ONLY,
			"2º andar": BASE_ONLY,
			"201": BASE_ONLY,
			"202": BASE_ONLY,
			Hall: BASE_ONLY,
		});

		const pintura = await createDiscipline(site, "Pintura", true);
		expect(await readTable(site)).toEqual({
			"Torre A": { ...BASE_ONLY, Pintura: false },
			"2º andar": { ...BASE_ONLY, Pintura: false },
			"201": { ...BASE_ONLY, Pintura: true },
			"202": { ...BASE_ONLY, Pintura: true },
			Hall: { ...BASE_ONLY, Pintura: true },
		});

		const piscina = await createDiscipline(site, "Piscina", false);
		expect(await readTable(site)).toEqual({
			"Torre A": { ...BASE_ONLY, Pintura: false, Piscina: false },
			"2º andar": { ...BASE_ONLY, Pintura: false, Piscina: false },
			"201": { ...BASE_ONLY, Pintura: true, Piscina: false },
			"202": { ...BASE_ONLY, Pintura: true, Piscina: false },
			Hall: { ...BASE_ONLY, Pintura: true, Piscina: false },
		});

		expect((await toggle(admin, site, site.hall, piscina, true)).status).toBe(
			200,
		);
		expect(await readTable(site)).toEqual({
			"Torre A": { ...BASE_ONLY, Pintura: false, Piscina: false },
			"2º andar": { ...BASE_ONLY, Pintura: false, Piscina: false },
			"201": { ...BASE_ONLY, Pintura: true, Piscina: false },
			"202": { ...BASE_ONLY, Pintura: true, Piscina: false },
			Hall: { ...BASE_ONLY, Pintura: true, Piscina: true },
		});

		expect(
			(await toggle(admin, site, site.floor, hidraulica, false)).status,
		).toBe(200);
		expect(await readTable(site)).toEqual({
			"Torre A": { ...BASE_ONLY, Pintura: false, Piscina: false },
			"2º andar": {
				Hidráulica: false,
				Elétrica: true,
				Pintura: false,
				Piscina: false,
			},
			"201": { ...BASE_ONLY, Pintura: true, Piscina: false },
			"202": { ...BASE_ONLY, Pintura: true, Piscina: false },
			Hall: { ...BASE_ONLY, Pintura: true, Piscina: true },
		});

		expect((await toggle(admin, site, site.u201, pintura, false)).status).toBe(
			200,
		);
		expect((await readTable(site))["201"]).toEqual({
			...BASE_ONLY,
			Pintura: false,
			Piscina: false,
		});
		expect((await readTable(site))["202"]).toEqual({
			...BASE_ONLY,
			Pintura: true,
			Piscina: false,
		});
		expect((await toggle(admin, site, site.u201, pintura, true)).status).toBe(
			200,
		);
		expect(await readTable(site)).toEqual({
			"Torre A": { ...BASE_ONLY, Pintura: false, Piscina: false },
			"2º andar": {
				Hidráulica: false,
				Elétrica: true,
				Pintura: false,
				Piscina: false,
			},
			"201": { ...BASE_ONLY, Pintura: true, Piscina: false },
			"202": { ...BASE_ONLY, Pintura: true, Piscina: false },
			Hall: { ...BASE_ONLY, Pintura: true, Piscina: true },
		});

		const u203 = await addUnit(site, "203");
		const fresh = await readTable(site, { "203": u203 });
		expect(fresh["203"]).toEqual({
			...BASE_ONLY,
			Pintura: true,
			Piscina: false,
		});
		expect(fresh["201"]).toEqual(fresh["202"]);
	});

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

		await toggle(admin, site, site.u201, piscina, true);
		await toggle(admin, site, site.u201, piscina, false);

		expect(
			await db
				.select()
				.from(locationDiscipline)
				.where(
					and(
						eq(locationDiscipline.locationId, site.u201),
						eq(locationDiscipline.disciplineId, piscina),
					),
				),
		).toEqual([]);
	});
});
describe("a location in a project that has no such discipline", () => {
	test("never leaks another project's catalog into a location read", async () => {
		const site = await createSite();
		await createDiscipline(site, "Pintura", true);
		const other = await createSite();

		expect(
			(await readDisciplines(other.projectId, other.u201)).map(
				({ name }) => name,
			),
		).toEqual(["Hidráulica", "Elétrica"]);
	});
});
