import { plan } from "../db/schema";
import { eq } from "drizzle-orm";
import { ProjectsService } from "../projects/projects.service";
import { useFilesWorld } from "../../test/files-support";
import {
	contentMarks,
	createSite,
	LONG_AGO,
	lastActivity,
	plansAt,
	planFile,
	planRows,
	rename,
	save,
	saved,
	setActivityLongAgo,
} from "../../test/plans-support";

const world = useFilesWorld();

describe("what a saved plan guarantees", () => {
	test("a repeated request keeps the project's last activity", async () => {
		const site = await createSite(world);
		const body = {
			fileId: await planFile(world, site.projectId),
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		};
		await saved(world.manager, site.projectId, body);
		await setActivityLongAgo(world, site.projectId);

		await saved(world.manager, site.projectId, body);

		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);
	});

	test("accepts the ids in capital letters and still refuses the same id twice", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);

		const [item] = await saved(world.manager, site.projectId, {
			fileId: fileId.toUpperCase(),
			name: "Planta",
			disciplineId: site.geral.toUpperCase(),
			locationIds: [site.unit901.toUpperCase()],
		});
		const twice = await save(world.manager, site.projectId, {
			fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit902, site.unit902.toUpperCase()],
		});

		expect(item).toMatchObject({ fileId, locationId: site.unit901 });
		expect(twice.status).toBe(400);
		expect(twice.body).toMatchObject({ code: "VALIDATION_FAILED" });
	});

	test("refuses a name with a null character instead of failing in the database", async () => {
		const site = await createSite(world);
		const [existing] = await saved(world.manager, site.projectId, {
			fileId: await planFile(world, site.projectId),
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});

		const saving = await save(world.manager, site.projectId, {
			fileId: await planFile(world, site.projectId),
			name: "Plan\u0000ta",
			disciplineId: site.geral,
			locationIds: [site.unit902],
		});
		const renaming = await rename(
			world.manager,
			site.projectId,
			existing!.id,
			"Plan\u0000ta",
		);

		expect([saving.status, renaming.status]).toEqual([400, 400]);
		expect(saving.body).toMatchObject({ code: "VALIDATION_FAILED" });
		expect(renaming.body).toMatchObject({ code: "VALIDATION_FAILED" });
	});

	test("a failure after the last write rolls back the revisions, the marks and the activity", async () => {
		const site = await createSite(world);
		const [old] = await saved(world.manager, site.projectId, {
			fileId: await planFile(world, site.projectId),
			name: "R00",
			disciplineId: site.hidraulica,
			locationIds: [site.unit901],
		});
		const next = await planFile(world, site.projectId);
		await setActivityLongAgo(world, site.projectId);
		const projects = world.app.get(ProjectsService);
		const touchActivity = projects.touchActivity.bind(projects);
		const failing = jest
			.spyOn(projects, "touchActivity")
			.mockImplementationOnce(async (projectId, at) => {
				await touchActivity(projectId, at);
				throw new Error("failed after every write");
			});

		const res = await save(world.manager, site.projectId, {
			fileId: next,
			name: "R01",
			disciplineId: site.hidraulica,
			locationIds: [site.unit901, site.unit902],
		});
		failing.mockRestore();

		expect(res.status).toBe(500);
		expect(await planRows(world, site.projectId)).toEqual([
			expect.objectContaining({ id: old!.id, supersededAt: null }),
		]);
		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);
		expect(await contentMarks(world, [site.unit902])).toEqual({
			[site.unit902]: false,
		});
	});

	test("the database refuses a second current plan of a location and discipline, and accepts a previous revision", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		const [current] = await saved(world.manager, site.projectId, {
			fileId,
			name: "R00",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});
		const row = {
			projectId: site.projectId,
			locationId: site.unit901,
			disciplineId: site.geral,
			fileId,
			width: current!.width,
			height: current!.height,
			name: "Outra",
		};

		await expect(world.db.insert(plan).values(row)).rejects.toThrow();
		await world.db.insert(plan).values({ ...row, supersededAt: new Date() });

		const rows = await world.db
			.select()
			.from(plan)
			.where(eq(plan.locationId, site.unit901));
		expect(rows.filter(({ supersededAt }) => supersededAt === null)).toEqual([
			expect.objectContaining({ id: current!.id }),
		]);
		expect(
			(await plansAt(world.manager, site.projectId, site.unit901)).map(
				({ pendingPins }) => pendingPins,
			),
		).toEqual([0, 0]);
	});
});
