import type { Plan, PlanList } from "@bluprint/shared";
import { freezeDate } from "../../test/fake-date";
import { FIXTURES, fixtureBytes } from "../../test/fixtures/files-fixtures";
import { bytesBehind, useFilesWorld } from "../../test/files-support";
import {
	contentMarks,
	createSite,
	LONG_AGO,
	lastActivity,
	locationPlansPath,
	planFile,
	planRows,
	plansAt,
	rename,
	save,
	saved,
	setActivityLongAgo,
} from "../../test/plans-support";

const world = useFilesWorld();

const anyId = expect.any(String) as string;
const anyTime = expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) as string;

describe("POST /api/projects/:id/plans", () => {
	test("saves one current plan per unit, floor and common area, sharing the file and its size", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		const { width, height } = FIXTURES.planPng;

		const items = await saved(world.manager, site.projectId, {
			fileId,
			name: "  Planta baixa - 9º andar ",
			disciplineId: site.hidraulica,
			locationIds: [site.unit901, site.floor, site.salao],
		});

		expect(items).toEqual(
			[site.unit901, site.floor, site.salao].map((locationId) => ({
				id: anyId,
				locationId,
				disciplineId: site.hidraulica,
				fileId,
				width,
				height,
				name: "Planta baixa - 9º andar",
				uploadedBy: world.manager.userId,
				uploadedAt: anyTime,
				supersededAt: null,
				pendingPins: 0,
			})),
		);
		for (const item of items) {
			expect(
				await plansAt(world.assistant, site.projectId, item.locationId),
			).toEqual([item]);
		}
	});

	test("accepts General at every kind of location that holds a plan", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);

		const items = await saved(world.manager, site.projectId, {
			fileId,
			name: "Arquitetônico",
			disciplineId: site.geral,
			locationIds: [site.unit902, site.floor, site.salao],
		});

		expect(items.map(({ disciplineId }) => disciplineId)).toEqual([
			site.geral,
			site.geral,
			site.geral,
		]);
	});

	test("turns the current plan of the discipline into a previous revision, and keeps the other disciplines", async () => {
		const site = await createSite(world);
		const first = await planFile(world, site.projectId);
		const second = await planFile(
			world,
			site.projectId,
			FIXTURES.cameraJpegTurned,
		);
		const [old] = await saved(world.manager, site.projectId, {
			fileId: first,
			name: "Hidráulica R00",
			disciplineId: site.hidraulica,
			locationIds: [site.unit901],
		});
		const [electrical] = await saved(world.manager, site.projectId, {
			fileId: first,
			name: "Elétrica R00",
			disciplineId: site.eletrica,
			locationIds: [site.unit901],
		});

		const [current] = await saved(world.assistant, site.projectId, {
			fileId: second,
			name: "Hidráulica R01",
			disciplineId: site.hidraulica,
			locationIds: [site.unit901],
		});

		expect(current).toMatchObject({
			fileId: second,
			name: "Hidráulica R01",
			width: FIXTURES.cameraJpegTurned.width,
			height: FIXTURES.cameraJpegTurned.height,
			uploadedBy: world.assistant.userId,
			supersededAt: null,
		});
		const listed = await plansAt(world.manager, site.projectId, site.unit901);
		expect(listed).toEqual([
			current,
			{ ...old, supersededAt: current!.uploadedAt },
			electrical,
		]);
	});

	test("lists previous revisions newest first under the current plan", async () => {
		const site = await createSite(world);
		const files = [
			await planFile(world, site.projectId),
			await planFile(world, site.projectId),
			await planFile(world, site.projectId),
		];
		for (const [index, fileId] of files.entries()) {
			await saved(world.manager, site.projectId, {
				fileId,
				name: `R0${index}`,
				disciplineId: site.geral,
				locationIds: [site.salao],
			});
		}

		const listed = await plansAt(world.manager, site.projectId, site.salao);

		expect(
			listed.map(({ name, supersededAt }) => [name, supersededAt === null]),
		).toEqual([
			["R02", true],
			["R01", false],
			["R00", false],
		]);
	});

	test("answers the same plans to a repeated request and creates no revision", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		const body = {
			fileId,
			name: "Planta do 9º",
			disciplineId: site.eletrica,
			locationIds: [site.unit901, site.unit902],
		};
		const first = await saved(world.manager, site.projectId, body);

		const again = await saved(world.manager, site.projectId, body);

		expect(again).toEqual(first);
		expect(await planRows(world, site.projectId)).toHaveLength(2);
	});

	test("a repeat that adds a location saves the plan only there", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		const body = {
			fileId,
			name: "Planta do 9º",
			disciplineId: site.eletrica,
			locationIds: [site.unit901],
		};
		const [kept] = await saved(world.manager, site.projectId, body);

		const items = await saved(world.manager, site.projectId, {
			...body,
			locationIds: [site.unit901, site.unit902],
		});

		expect(items[0]).toEqual(kept);
		expect(items[1]).toMatchObject({ locationId: site.unit902, fileId });
		expect(await planRows(world, site.projectId)).toHaveLength(2);
		expect(
			(await planRows(world, site.projectId)).every(
				({ supersededAt }) => supersededAt === null,
			),
		).toBe(true);
	});

	test("marks each location, and the units under a floor, as having received content", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);

		await saved(world.manager, site.projectId, {
			fileId,
			name: "Planta do andar",
			disciplineId: site.geral,
			locationIds: [site.floor, site.salao],
		});

		expect(
			await contentMarks(world, [site.unit901, site.unit902, site.salao]),
		).toEqual({
			[site.unit901]: true,
			[site.unit902]: true,
			[site.salao]: true,
		});
	});

	test("moves the project's last activity to when the plan was saved", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		await setActivityLongAgo(world, site.projectId);

		const [item] = await saved(world.manager, site.projectId, {
			fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});

		expect(await lastActivity(world, site.projectId)).toEqual(
			new Date(item!.uploadedAt),
		);
	});

	test("a refused request saves no plan, marks nothing and keeps the last activity", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		await setActivityLongAgo(world, site.projectId);

		const res = await save(world.manager, site.projectId, {
			fileId,
			name: "Planta",
			disciplineId: site.geral,
			locationIds: [site.unit901, site.tower],
		});

		expect(res.status).toBe(400);
		expect(await planRows(world, site.projectId)).toEqual([]);
		expect(await contentMarks(world, [site.unit901])).toEqual({
			[site.unit901]: false,
		});
		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);
	});
});

describe("GET /api/projects/:id/locations/:locationId/plans", () => {
	test("orders the disciplines as the project lists them", async () => {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		for (const disciplineId of [site.eletrica, site.geral, site.hidraulica]) {
			await saved(world.manager, site.projectId, {
				fileId,
				name: "Planta",
				disciplineId,
				locationIds: [site.unit902],
			});
		}

		const listed = await plansAt(world.manager, site.projectId, site.unit902);

		expect(listed.map(({ disciplineId }) => disciplineId)).toEqual([
			site.geral,
			site.hidraulica,
			site.eletrica,
		]);
	});

	test("answers an empty list for a tower and for a location without plans", async () => {
		const site = await createSite(world);

		expect(await plansAt(world.manager, site.projectId, site.tower)).toEqual(
			[],
		);
		expect(await plansAt(world.manager, site.projectId, site.unit901)).toEqual(
			[],
		);
	});

	test("answers 404 LOCATION_NOT_FOUND for a location of another project", async () => {
		const site = await createSite(world);
		const other = await createSite(world);

		const res = await world.manager.agent.get(
			locationPlansPath(site.projectId, other.unit901),
		);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "LOCATION_NOT_FOUND" });
	});

	describe("#622: the signed link to each plan's image", () => {
		const HOUR_MS = 60 * 60 * 1000;

		afterEach(() => {
			jest.useRealTimers();
		});

		async function onePlanListed() {
			const site = await createSite(world);
			const fileId = await planFile(world, site.projectId);
			await saved(world.manager, site.projectId, {
				fileId,
				name: "Planta R00",
				disciplineId: site.geral,
				locationIds: [site.unit901],
			});
			return {
				fileId,
				link: async () => {
					const res = await world.assistant.agent.get(
						locationPlansPath(site.projectId, site.unit901),
					);
					expect(res.status).toBe(200);
					return (res.body as PlanList).items[0]!.imageUrl;
				},
				redirect: async () => {
					const res = await world.assistant.agent.get(`/api/files/${fileId}`);
					expect(res.status).toBe(302);
					return res.headers.location;
				},
			};
		}

		test("is the link the file route redirects to all through one hour, and it opens the image", async () => {
			const listed = await onePlanListed();
			const hour = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
			freezeDate(hour + 1000);
			const link = await listed.link();

			jest.setSystemTime(hour + HOUR_MS - 1000);

			expect(await listed.redirect()).toBe(link);
			expect(await listed.link()).toBe(link);
			expect(await bytesBehind(link)).toEqual(
				fixtureBytes(FIXTURES.planPng.name),
			);
		});

		test("is a new link once the hour turns, the one the file route then redirects to", async () => {
			const listed = await onePlanListed();
			const now = Date.now();
			freezeDate(now);
			const before = await listed.link();

			jest.setSystemTime(Math.floor(now / HOUR_MS) * HOUR_MS + HOUR_MS);
			const after = await listed.link();

			expect(after).not.toBe(before);
			expect(await listed.redirect()).toBe(after);
		});
	});
});

describe("PATCH /api/projects/:id/plans/:planId", () => {
	async function onePlan(): Promise<{ projectId: string; plan: Plan }> {
		const site = await createSite(world);
		const fileId = await planFile(world, site.projectId);
		const [plan] = await saved(world.manager, site.projectId, {
			fileId,
			name: "Planta R00",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});
		return { projectId: site.projectId, plan: plan! };
	}

	test("changes only the name, trimmed, and keeps the last activity", async () => {
		const { projectId, plan } = await onePlan();
		await setActivityLongAgo(world, projectId);

		const res = await rename(world.assistant, projectId, plan.id, "  Térreo  ");

		expect(res.status).toBe(200);
		expect(res.body).toEqual({ ...plan, name: "Térreo" });
		expect(await plansAt(world.manager, projectId, plan.locationId)).toEqual([
			{ ...plan, name: "Térreo" },
		]);
		expect(await lastActivity(world, projectId)).toEqual(LONG_AGO);
	});

	test("renames a previous revision", async () => {
		const site = await createSite(world);
		const [old] = await saved(world.manager, site.projectId, {
			fileId: await planFile(world, site.projectId),
			name: "R00",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});
		await saved(world.manager, site.projectId, {
			fileId: await planFile(world, site.projectId),
			name: "R01",
			disciplineId: site.geral,
			locationIds: [site.unit901],
		});

		const res = await rename(
			world.manager,
			site.projectId,
			old!.id,
			"R00 antiga",
		);

		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({
			name: "R00 antiga",
			supersededAt: anyTime,
		});
	});

	test("answers 404 PLAN_NOT_FOUND for a plan of another project", async () => {
		const { plan } = await onePlan();
		const other = await createSite(world);

		const res = await rename(world.manager, other.projectId, plan.id, "Outra");

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "PLAN_NOT_FOUND" });
	});

	test("refuses a blank name", async () => {
		const { projectId, plan } = await onePlan();

		const res = await rename(world.manager, projectId, plan.id, "   ");

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
	});
});
