import { problemDetailsSchema, projectListSchema } from "@bluprint/shared";
import {
	PROJECTS,
	admin,
	paginated,
	paginatedIds,
	paginatedIdsByName,
	paginatedIdsByActivity,
	NAMES_ALPHABETICAL,
	page,
	useProjectsWorld,
} from "../../test/projects-support";

useProjectsWorld({ catalog: true });

describe("GET /api/projects pagination", () => {
	test("answers 12 projects by default, with the total across every page", async () => {
		const { items, total } = await page("");

		expect(items.map((p) => p.id)).toEqual(paginatedIdsByActivity.slice(0, 12));
		expect(total).toBe(26);
	});

	test("walks every page by my recent use, ties broken by id, without repeating or skipping", async () => {
		const walked = [
			...(await page("page=1")).items,
			...(await page("page=2")).items,
			...(await page("page=3")).items,
		].map((p) => p.id);

		expect(walked).toEqual(paginatedIdsByActivity);
	});

	test("the last page holds the remainder", async () => {
		const { items, total } = await page("page=3");

		expect(items).toHaveLength(2);
		expect(total).toBe(26);
	});

	test("a page past the last answers no items and the real total", async () => {
		expect(await page("page=9")).toEqual({
			items: [],
			total: 26,
			counts: { active: 26, delivered: 0 },
		});
	});

	test("honours a page size", async () => {
		const { items } = await page("page=2&pageSize=5");

		expect(items.map((p) => p.id)).toEqual(paginatedIdsByActivity.slice(5, 10));
	});

	test("no page reaches another organization's project, nor counts it", async () => {
		const { items, total } = await page("pageSize=100");

		expect(total).toBe(26);
		expect(items.map((p) => p.id)).toEqual(paginatedIdsByActivity);

		const other = projectListSchema.parse(
			(await admin.agent.get(`${PROJECTS}?pageSize=100`)).body,
		);
		expect(other.total).toBe(3);
		expect(other.items.filter((p) => paginatedIds.includes(p.id))).toEqual([]);
	});

	test.each([
		"page=0",
		"page=abc",
		"pageSize=0",
		"pageSize=101",
		"page=1.5",
		"sort=bogus",
		"sort=Name",
	])("rejects %s", async (query) => {
		const res = await paginated.agent.get(`${PROJECTS}?${query}`);

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
	});
});

describe("GET /api/projects sort", () => {
	async function walk(sort: string) {
		return [
			...(await page(`sort=${sort}&page=1`)).items,
			...(await page(`sort=${sort}&page=2`)).items,
			...(await page(`sort=${sort}&page=3`)).items,
		];
	}

	test("recent is newest first", async () => {
		expect((await walk("recent")).map((p) => p.id)).toEqual(paginatedIds);
	});

	test("name walks every page in pt-BR alphabetical order, ignoring accents and case", async () => {
		const walked = await walk("name");

		expect(walked.map((p) => p.name)).toEqual(NAMES_ALPHABETICAL);
	});

	test("name breaks a tie by id, so pages never repeat or skip a project", async () => {
		const walked = await walk("name");

		expect(walked.map((p) => p.id)).toEqual(paginatedIdsByName);
	});

	test("name keeps the total", async () => {
		expect((await page("sort=name")).total).toBe(26);
	});

	test("activity walks every page by last activity, most recent first, ties broken by id", async () => {
		const walked = await walk("activity");

		expect(walked.map((p) => p.id)).toEqual(paginatedIdsByActivity);
		expect(walked.map((p) => p.id)).not.toEqual(paginatedIds);
	});

	test("activity reports each project's last activity", async () => {
		const { items } = await page("sort=activity&pageSize=100");

		const times = items.map((p) => Date.parse(p.lastActivityAt));
		expect(times).toEqual(times.toSorted((a, b) => b - a));
		expect(times[0]).toBe(Date.UTC(2026, 0, 1) + 12 * 60_000);
	});
});
