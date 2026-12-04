import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { project } from "../../db/schema";
import {
	db,
	admin,
	manager,
	assistant,
	outsider,
	createSite,
	disciplineIdOf,
	readTable,
	apply,
	useDisciplineBatchesWorld,
} from "../../../test/discipline-batches-support";

useDisciplineBatchesWorld();

describe("POST /api/projects/:id/discipline-batches", () => {
	test("refuses the whole batch with LOCATION_NOT_FOUND and the missing ids when a chosen location is gone", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const gone = randomUUID();
		const before = await readTable(site);

		const res = await apply(admin, site.projectId, {
			target: {
				type: "locations",
				locationIds: [site.ids["201"], site.ids["202"], gone],
			},
			off: [hidraulica],
			on: [],
		});

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "LOCATION_NOT_FOUND", ids: [gone] });
		expect(await readTable(site)).toEqual(before);
	});

	test("answers LOCATION_NOT_FOUND for a location of another project", async () => {
		const site = await createSite();
		const other = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");

		const res = await apply(admin, site.projectId, {
			target: { type: "floor", locationId: other.ids["2º andar"] },
			off: [hidraulica],
			on: [],
		});

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({
			code: "LOCATION_NOT_FOUND",
			ids: [other.ids["2º andar"]],
		});
	});

	test.each([
		["a floor in the chosen locations", "locations", ["201", "2º andar"]],
		["a tower in the chosen locations", "locations", ["201", "Torre A"]],
		["a floor target that is a unit", "floor", ["201"]],
		["a floor target that is a tower", "floor", ["Torre A"]],
		["a tower target that is a floor", "tower", ["2º andar"]],
		["a tower target that is a common area", "tower", ["Salão"]],
	])(
		"refuses %s with LOCATION_KIND_INVALID and changes nothing",
		async (_label, type, places) => {
			const site = await createSite();
			const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
			const before = await readTable(site);
			const ids = places.map((place) => site.ids[place]!);

			const res = await apply(admin, site.projectId, {
				target:
					type === "locations"
						? { type, locationIds: ids }
						: { type, locationId: ids[0] },
				off: [hidraulica],
				on: [],
			});

			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({ code: "LOCATION_KIND_INVALID" });
			expect(await readTable(site)).toEqual(before);
		},
	);

	test("refuses General with DISCIPLINE_IS_GENERAL and a foreign or unknown discipline with DISCIPLINE_NOT_FOUND", async () => {
		const site = await createSite();
		const other = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const geral = await disciplineIdOf(site.projectId, "Geral");
		const foreign = await disciplineIdOf(other.projectId, "Hidráulica");
		const before = await readTable(site);
		const target = { type: "floor", locationId: site.ids["2º andar"] };

		const general = await apply(admin, site.projectId, {
			target,
			off: [hidraulica, geral],
			on: [],
		});
		const foreigner = await apply(admin, site.projectId, {
			target,
			off: [hidraulica, foreign],
			on: [],
		});
		const unknown = await apply(admin, site.projectId, {
			target,
			off: [],
			on: [randomUUID()],
		});

		expect(general.status).toBe(409);
		expect(general.body).toMatchObject({ code: "DISCIPLINE_IS_GENERAL" });
		expect(foreigner.status).toBe(404);
		expect(foreigner.body).toMatchObject({ code: "DISCIPLINE_NOT_FOUND" });
		expect(unknown.status).toBe(404);
		expect(unknown.body).toMatchObject({ code: "DISCIPLINE_NOT_FOUND" });
		expect(await readTable(site)).toEqual(before);
	});

	test("refuses a discipline in both lists, an empty batch and repeated ids with 400", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const eletrica = await disciplineIdOf(site.projectId, "Elétrica");
		const target = { type: "floor", locationId: site.ids["2º andar"] };
		const unit = site.ids["201"]!;
		const before = await readTable(site);

		const bodies = [
			{ target, on: [hidraulica], off: [hidraulica] },
			{ target, on: [], off: [] },
			{ target, on: [hidraulica, hidraulica], off: [] },
			{ target, on: [], off: [eletrica, eletrica] },
			{
				target: { type: "locations", locationIds: [] },
				on: [],
				off: [eletrica],
			},
			{
				target: { type: "locations", locationIds: [unit, unit] },
				on: [],
				off: [eletrica],
			},
			{
				target: {
					type: "locations",
					locationIds: Array.from({ length: 5001 }, () => randomUUID()),
				},
				on: [],
				off: [eletrica],
			},
			{ target: { type: "floor" }, on: [], off: [eletrica] },
			{ target: { type: "garden", locationId: unit }, on: [], off: [eletrica] },
			{ target, on: ["nope"], off: [] },
		];
		for (const body of bodies) {
			const res = await apply(admin, site.projectId, body);
			expect(res.status).toBe(400);
			expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
		}
		expect(await readTable(site)).toEqual(before);
	});

	test("refuses every batch on a delivered project with PROJECT_DELIVERED", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const before = await readTable(site);
		await db
			.update(project)
			.set({ status: "delivered" })
			.where(eq(project.id, site.projectId));

		for (const who of [admin, manager, assistant]) {
			const res = await apply(who, site.projectId, {
				target: { type: "floor", locationId: site.ids["2º andar"] },
				off: [hidraulica],
				on: [],
			});
			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		}
		expect(await readTable(site)).toEqual(before);
	});

	test("lets a manager and an assistant apply a batch and hides the project from an outsider", async () => {
		const site = await createSite();
		const hidraulica = await disciplineIdOf(site.projectId, "Hidráulica");
		const body = {
			target: { type: "floor", locationId: site.ids["2º andar"] },
			off: [hidraulica],
			on: [],
		};

		for (const who of [manager, assistant]) {
			const res = await apply(who, site.projectId, body);
			expect(res.status).toBe(200);
			expect(res.body).toEqual({ locations: 4 });
		}
		const outsiderRes = await apply(outsider, site.projectId, body);
		expect(outsiderRes.status).toBe(404);
		expect(outsiderRes.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
	});
});
