import type { PlanList } from "@bluprint/shared";
import request from "supertest";
import type { Person } from "../../test/auth-support";
import { FIXTURES } from "../../test/fixtures/files-fixtures";
import { deliver, useFilesWorld } from "../../test/files-support";
import {
	createSite,
	locationPlansPath,
	pendingPlanFile,
	planFile,
	planRows,
	plansPath,
	rename,
	save,
	saved,
	type Site,
	withoutLink,
} from "../../test/plans-support";

const world = useFilesWorld();

async function siteWithFile(): Promise<Site & { fileId: string }> {
	const site = await createSite(world);
	return { ...site, fileId: await planFile(world, site.projectId) };
}

async function extraDiscipline(projectId: string, name: string) {
	const res = await world.admin.agent
		.post(`/api/projects/${projectId}/disciplines`)
		.send({ id: crypto.randomUUID(), name, appliesEverywhere: true });
	expect(res.status).toBe(201);
	return res.body as { id: string; hasOwnPlan: boolean };
}

describe("POST /api/projects/:id/plans refuses", () => {
	test("a file that was not confirmed with 409 FILE_NOT_READY", async () => {
		const site = await createSite(world);
		const fileId = await pendingPlanFile(world, site.projectId);

		const res = await save(world.manager, site.projectId, {
			fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "FILE_NOT_READY" });
	});

	test("a file of another project with 409 FILE_NOT_READY", async () => {
		const site = await createSite(world);
		const other = await siteWithFile();

		const res = await save(world.manager, site.projectId, {
			fileId: other.fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "FILE_NOT_READY" });
	});

	test("a file uploaded as a pin photo with 409 FILE_NOT_READY", async () => {
		const site = await createSite(world);
		const photo = await planFile(
			world,
			site.projectId,
			FIXTURES.pinPhotoJpeg,
			"pin_photo",
		);

		const res = await save(world.manager, site.projectId, {
			fileId: photo,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "FILE_NOT_READY" });
	});

	test("a discipline of another project with 400 DISCIPLINE_NOT_FOUND", async () => {
		const site = await siteWithFile();
		const other = await createSite(world);

		const res = await save(world.manager, site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: other.hidraulica,
			locationIds: [site.unit901],
		});

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ code: "DISCIPLINE_NOT_FOUND" });
	});

	test("a discipline without a plan of its own with 409 DISCIPLINE_WITHOUT_PLAN", async () => {
		const site = await siteWithFile();
		const painting = await extraDiscipline(site.projectId, "Pintura");
		expect(painting.hasOwnPlan).toBe(false);

		const res = await save(world.manager, site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: painting.id,
			locationIds: [site.unit901],
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "DISCIPLINE_WITHOUT_PLAN" });
	});

	test("a tower, or a location of another project, with 400 PLAN_LOCATION_INVALID naming them", async () => {
		const site = await siteWithFile();
		const other = await createSite(world);

		const res = await save(world.manager, site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901, site.tower, other.unit902],
		});

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({
			code: "PLAN_LOCATION_INVALID",
			ids: [site.tower, other.unit902],
		});
	});

	test("the whole request when the discipline is turned off at one location, with 409 DISCIPLINE_NOT_APPLIED naming it", async () => {
		const site = await siteWithFile();
		const turnedOff = await world.admin.agent
			.put(
				`/api/projects/${site.projectId}/locations/${site.unit902}/disciplines/${site.hidraulica}`,
			)
			.send({ applies: false });
		expect(turnedOff.status).toBe(200);

		const res = await save(world.manager, site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: site.hidraulica,
			locationIds: [site.unit901, site.unit902],
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({
			code: "DISCIPLINE_NOT_APPLIED",
			ids: [site.unit902],
		});
		expect(await planRows(world, site.projectId)).toEqual([]);
	});

	test.each([
		["no location", []],
		["a repeated location", "repeat"],
	] as const)("%s with 400 VALIDATION_FAILED", async (_, locations) => {
		const site = await siteWithFile();

		const res = await save(world.manager, site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: locations === "repeat" ? [site.unit901, site.unit901] : [],
		});

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
	});
});

describe("a delivered project", () => {
	test("refuses saving and renaming with 409 PROJECT_DELIVERED, and still lists", async () => {
		const site = await siteWithFile();
		const [plan] = await saved(world.manager, site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});
		await deliver(world, site.projectId);

		const saving = await save(world.manager, site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit902],
		});
		const renaming = await rename(
			world.admin,
			site.projectId,
			plan!.id,
			"Nova",
		);
		const listing = await world.manager.agent.get(
			locationPlansPath(site.projectId, site.unit901),
		);

		expect(saving.status).toBe(409);
		expect(saving.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		expect(renaming.status).toBe(409);
		expect(renaming.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		expect(listing.status).toBe(200);
		expect((listing.body as PlanList).items.map(withoutLink)).toEqual([plan]);
	});
});

describe("who saves, lists and renames plans", () => {
	const writers: [string, () => Person][] = [
		["the manager", () => world.manager],
		["the assistant", () => world.assistant],
		[
			"the organization's admin without a role in the project",
			() => world.admin,
		],
	];

	test.each(writers)("%s saves, lists and renames", async (_, who) => {
		const site = await siteWithFile();

		const saving = await save(who(), site.projectId, {
			fileId: site.fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});
		const listing = await who().agent.get(
			locationPlansPath(site.projectId, site.unit901),
		);
		const planId = (saving.body as { items: { id: string }[] }).items[0]!.id;
		const renaming = await rename(who(), site.projectId, planId, "Térreo");

		expect([saving.status, listing.status, renaming.status]).toEqual([
			201, 200, 200,
		]);
	});

	const outsiders: [string, () => Person][] = [
		[
			"a member of the organization without a role in the project",
			() => world.unlinked,
		],
		["the admin of another organization", () => world.otherAdmin],
	];

	test.each(outsiders)(
		"%s gets 404 PROJECT_NOT_FOUND everywhere",
		async (_, who) => {
			const site = await siteWithFile();
			const [plan] = await saved(world.manager, site.projectId, {
				fileId: site.fileId,
				name: "Planta",
				disciplineId: site.geral,
				locationIds: [site.unit901],
			});

			const answers = await Promise.all([
				save(who(), site.projectId, {
					fileId: site.fileId,
					name: "Planta",
					disciplineId: site.geral,
					locationIds: [site.unit902],
				}),
				who().agent.get(locationPlansPath(site.projectId, site.unit901)),
				rename(who(), site.projectId, plan!.id, "Térreo"),
			]);

			expect(answers.map(({ status }) => status)).toEqual([404, 404, 404]);
			expect(
				answers.map(({ body }) => (body as { code: string }).code),
			).toEqual([
				"PROJECT_NOT_FOUND",
				"PROJECT_NOT_FOUND",
				"PROJECT_NOT_FOUND",
			]);
		},
	);

	test("a caller without a session gets 401", async () => {
		const site = await createSite(world);

		const res = await request(world.server)
			.post(plansPath(site.projectId))
			.send({
				fileId: await planFile(world, site.projectId),
				name: "Planta",
				disciplineId: site.geral,
				locationIds: [site.unit901],
			});
		const listing = await request(world.server).get(
			locationPlansPath(site.projectId, site.unit901),
		);

		expect(res.status).toBe(401);
		expect(listing.status).toBe(401);
	});
});
