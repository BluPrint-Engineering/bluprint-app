import type { CreatePin, Pin } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import type { Person } from "../../test/auth-support";
import { deliver, useFilesWorld } from "../../test/files-support";
import {
	createPin,
	pinInput,
	pinPhotoInput,
	savePinPlan,
} from "../../test/pins-support";
import {
	contentMarks,
	createSite,
	FILE_GONE,
	FILE_KEPT,
	LONG_AGO,
	lastActivity,
	type PlanFields,
	planFile,
	planRows,
	plansAt,
	removePlan,
	saved,
	setActivityLongAgo,
	type Site,
	watchFiles,
} from "../../test/plans-support";
import { pin, pinPhoto } from "../db/schema";

const world = useFilesWorld();

async function pinned(
	site: Site,
	plan: PlanFields,
	extraPhotos = 0,
): Promise<CreatePin> {
	const input = await pinInput(world, site.projectId, plan.id, site.hidraulica);
	for (let i = 0; i < extraPhotos; i++) {
		input.photos.push(await pinPhotoInput(world, site.projectId));
	}
	const res = await createPin(world.manager, site.projectId, input);
	expect(res.status).toBe(201);
	return input;
}

const photoFiles = (input: CreatePin) =>
	input.photos.flatMap(({ fileId, thumbnailId }) => [fileId, thumbnailId]);

async function pinRowsOf(projectId: string) {
	const pins = await world.db
		.select({ id: pin.id })
		.from(pin)
		.where(eq(pin.projectId, projectId));
	const photos = await world.db
		.select({ id: pinPhoto.id })
		.from(pinPhoto)
		.where(eq(pinPhoto.projectId, projectId));
	return { pins: pins.length, photos: photos.length };
}

async function revisions(
	site: Site,
	names: string[],
	locationId = site.unit901,
	disciplineId = site.hidraulica,
): Promise<PlanFields[]> {
	const plans: PlanFields[] = [];
	for (const name of names) {
		plans.push(await savePinPlan(world, site, locationId, disciplineId, name));
	}
	return plans;
}

describe("DELETE /api/projects/:id/plans/:planId", () => {
	test("deletes the plan with its pins and photos, and takes the image, photos and thumbnails out of storage", async () => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);
		const first = await pinned(site, plan, 1);
		const second = await pinned(site, plan);
		const files = await watchFiles(world, [
			plan.fileId,
			...photoFiles(first),
			...photoFiles(second),
		]);

		const res = await removePlan(world.manager, site.projectId, plan.id);

		expect(res.status).toBe(204);
		expect(await planRows(world, site.projectId)).toEqual([]);
		expect(await pinRowsOf(site.projectId)).toEqual({ pins: 0, photos: 0 });
		expect(Object.values(await files())).toEqual(Array(7).fill(FILE_GONE));
	});

	test("keeps an image another location's plan still uses, and takes it out with the last plan", async () => {
		const site = await createSite(world);
		const [at901, at902] = await saved(world.manager, site.projectId, {
			fileId: await planFile(world, site.projectId),
			name: "Planta tipo",
			disciplineId: site.geral,
			locationIds: [site.unit901, site.unit902],
		});
		const files = await watchFiles(world, [at901!.fileId]);

		const first = await removePlan(world.manager, site.projectId, at901!.id);
		const afterFirst = await files();
		const opening = await world.manager.agent.get(
			`/api/files/${at902!.fileId}`,
		);
		const last = await removePlan(world.manager, site.projectId, at902!.id);

		expect([first.status, last.status]).toEqual([204, 204]);
		expect(afterFirst).toEqual({ [at901!.fileId]: FILE_KEPT });
		expect(opening.status).toBe(302);
		expect(await files()).toEqual({ [at901!.fileId]: FILE_GONE });
	});

	test("makes the newest previous revision the current plan when the current one goes", async () => {
		const site = await createSite(world);
		const [r00, r01, r02] = await revisions(site, ["R00", "R01", "R02"]);

		const res = await removePlan(world.manager, site.projectId, r02!.id);

		expect(res.status).toBe(204);
		expect(
			(await plansAt(world.manager, site.projectId, site.unit901)).map(
				({ id, supersededAt }) => ({ id, current: supersededAt === null }),
			),
		).toEqual([
			{ id: r01!.id, current: true },
			{ id: r00!.id, current: false },
		]);
	});

	test("brings back a previous revision only from the deleted plan's location and discipline", async () => {
		const site = await createSite(world);
		const [, , r02] = await revisions(site, ["R00", "R01", "R02"]);
		const [g00] = await revisions(
			site,
			["G00", "G01"],
			site.unit901,
			site.geral,
		);
		const [x00] = await revisions(site, ["X00", "X01"], site.unit902);

		const res = await removePlan(world.manager, site.projectId, r02!.id);

		expect(res.status).toBe(204);
		expect(
			(await planRows(world, site.projectId))
				.filter(({ id }) => id === g00!.id || id === x00!.id)
				.map(({ supersededAt }) => supersededAt !== null),
		).toEqual([true, true]);
	});

	test("deleting a previous revision leaves the current plan and the other revisions as they were", async () => {
		const site = await createSite(world);
		const [r00, r01, r02] = await revisions(site, ["R00", "R01", "R02"]);
		const before = await plansAt(world.manager, site.projectId, site.unit901);

		const res = await removePlan(world.manager, site.projectId, r01!.id);

		expect(res.status).toBe(204);
		expect(await plansAt(world.manager, site.projectId, site.unit901)).toEqual(
			before.filter(({ id }) => id !== r01!.id),
		);
		expect(before.map(({ id }) => id)).toEqual([r02!.id, r01!.id, r00!.id]);
	});

	test("keeps the location marked as used and moves the last activity", async () => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);
		await pinned(site, plan);
		await setActivityLongAgo(world, site.projectId);

		const res = await removePlan(world.manager, site.projectId, plan.id);

		expect(res.status).toBe(204);
		expect(await contentMarks(world, [site.unit901])).toEqual({
			[site.unit901]: true,
		});
		expect((await lastActivity(world, site.projectId)) > LONG_AGO).toBe(true);
	});

	test("the next pin at the location takes a number the deleted pins never had", async () => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);
		await pinned(site, plan);

		const res = await removePlan(world.manager, site.projectId, plan.id);
		const next = await savePinPlan(world, site, site.unit901, site.geral);
		const created = await createPin(
			world.manager,
			site.projectId,
			await pinInput(world, site.projectId, next.id, site.hidraulica),
		);

		expect(res.status).toBe(204);
		expect(created.status).toBe(201);
		expect((created.body as Pin).number).toBe(2);
	});

	test("answers 404 PLAN_NOT_FOUND for a plan of another project and deletes nothing", async () => {
		const site = await createSite(world);
		const other = await createSite(world);
		const plan = await savePinPlan(world, other, other.unit901, other.geral);

		const res = await removePlan(world.manager, site.projectId, plan.id);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "PLAN_NOT_FOUND" });
		expect(await planRows(world, other.projectId)).toHaveLength(1);
	});

	test("refuses a delivered project with 409 PROJECT_DELIVERED and deletes nothing", async () => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);
		await deliver(world, site.projectId);

		const res = await removePlan(world.admin, site.projectId, plan.id);

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		expect(await planRows(world, site.projectId)).toHaveLength(1);
	});
});

describe("who deletes a plan", () => {
	const manager: [string, () => Person] = ["the manager", () => world.manager];
	const admin: [string, () => Person] = [
		"the organization's admin without a role in the project",
		() => world.admin,
	];
	const assistant: [string, () => Person] = [
		"the assistant",
		() => world.assistant,
	];

	test.each([manager, assistant, admin])(
		"%s deletes a plan without pins",
		async (_, who) => {
			const site = await createSite(world);
			const plan = await savePinPlan(world, site, site.unit901, site.geral);

			const res = await removePlan(who(), site.projectId, plan.id);

			expect(res.status).toBe(204);
			expect(await planRows(world, site.projectId)).toEqual([]);
		},
	);

	test.each([manager, admin])("%s deletes a plan with pins", async (_, who) => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);
		await pinned(site, plan);

		const res = await removePlan(who(), site.projectId, plan.id);

		expect(res.status).toBe(204);
		expect(await planRows(world, site.projectId)).toEqual([]);
		expect(await pinRowsOf(site.projectId)).toEqual({ pins: 0, photos: 0 });
	});

	test("the assistant gets 403 for a plan with pins, and the plan, pins and files stay", async () => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);
		const input = await pinned(site, plan);
		const files = await watchFiles(world, [plan.fileId, ...photoFiles(input)]);

		const res = await removePlan(world.assistant, site.projectId, plan.id);

		expect(res.status).toBe(403);
		expect(await planRows(world, site.projectId)).toHaveLength(1);
		expect(await pinRowsOf(site.projectId)).toEqual({ pins: 1, photos: 1 });
		expect(Object.values(await files())).toEqual(Array(3).fill(FILE_KEPT));
	});

	test.each([
		[
			"a member of the organization without a role in the project",
			() => world.unlinked,
		],
		["the admin of another organization", () => world.otherAdmin],
	])("%s gets 404 PROJECT_NOT_FOUND", async (_, who) => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);

		const res = await removePlan(who(), site.projectId, plan.id);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
		expect(await planRows(world, site.projectId)).toHaveLength(1);
	});

	test("a caller without a session gets 401", async () => {
		const site = await createSite(world);
		const plan = await savePinPlan(world, site, site.unit901, site.geral);

		const res = await request(world.server).delete(
			`/api/projects/${site.projectId}/plans/${plan.id}`,
		);

		expect(res.status).toBe(401);
		expect(await planRows(world, site.projectId)).toHaveLength(1);
	});
});
