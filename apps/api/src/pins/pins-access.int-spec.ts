import type { OpenAPIObject } from "@nestjs/swagger";
import { and, eq } from "drizzle-orm";
import request from "supertest";
import { deliver, useFilesWorld } from "../../test/files-support";
import {
	createPin,
	pinInput,
	pinPath,
	pinsPath,
	pinSite,
	planPinsPath,
	savePinPlan,
} from "../../test/pins-support";
import { pin, projectUse } from "../db/schema";

const world = useFilesWorld();

describe("#474: pin visibility and list filters", () => {
	test.each(["manager", "assistant", "admin"] as const)(
		"the %s writes and reads pins on a visible project",
		async (role) => {
			const { site, plan, input } = await pinSite(world);
			const person = world[role];

			const post = await createPin(person, site.projectId, input);
			const list = await person.agent.get(
				planPinsPath(site.projectId, plan.id),
			);
			const get = await person.agent.get(pinPath(site.projectId, input.id));

			expect([post.status, list.status, get.status]).toEqual([201, 200, 200]);
			expect(get.body).toMatchObject({
				id: input.id,
				createdBy: person.userId,
			});
			expect(list.body).toMatchObject({
				items: [{ id: input.id, photoCount: 1 }],
			});
		},
	);

	test.each(["unlinked", "otherAdmin"] as const)(
		"hides pins and refuses create for %s",
		async (role) => {
			const { site, plan, input } = await pinSite(world);
			expect(
				(await createPin(world.manager, site.projectId, input)).status,
			).toBe(201);
			const person = world[role];

			const replies = await Promise.all([
				createPin(person, site.projectId, input),
				person.agent.get(planPinsPath(site.projectId, plan.id)),
				person.agent.get(pinPath(site.projectId, input.id)),
			]);

			for (const reply of replies) {
				expect(reply.status).toBe(404);
				expect(reply.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
			}
		},
	);

	test("rejects writes after delivery even for an existing pin id but still permits reading", async () => {
		const { site, plan, input } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);
		await deliver(world, site.projectId);

		const post = await createPin(world.admin, site.projectId, input);
		const list = await world.admin.agent.get(
			planPinsPath(site.projectId, plan.id),
		);
		const get = await world.admin.agent.get(pinPath(site.projectId, input.id));

		expect(post.status).toBe(409);
		expect(post.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		expect([list.status, get.status]).toEqual([200, 200]);
	});

	test("does not resolve plan or pin ids of another project even if both projects are visible", async () => {
		const { site, plan, input } = await pinSite(world);
		const other = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);

		const create = await createPin(world.admin, other.site.projectId, {
			...other.input,
			planId: plan.id,
		});
		const list = await world.admin.agent.get(
			planPinsPath(other.site.projectId, plan.id),
		);
		const get = await world.admin.agent.get(
			pinPath(other.site.projectId, input.id),
		);

		expect([create.status, list.status, get.status]).toEqual([404, 404, 404]);
		expect(create.body).toMatchObject({ code: "PLAN_NOT_FOUND" });
		expect(list.body).toMatchObject({ code: "PLAN_NOT_FOUND" });
		expect(get.body).toMatchObject({ code: "PIN_NOT_FOUND" });
	});

	test("defaults to pending on the selected plan and includes completed pins with status=all", async () => {
		const { site, plan, input } = await pinSite(world);
		const complete = await pinInput(
			world,
			site.projectId,
			plan.id,
			site.eletrica,
		);
		const otherPlan = await savePinPlan(
			world,
			site,
			site.unit901,
			site.eletrica,
		);
		const elsewhere = await pinInput(world, site.projectId, otherPlan.id);
		for (const body of [input, complete, elsewhere]) {
			expect(
				(await createPin(world.manager, site.projectId, body)).status,
			).toBe(201);
		}
		await world.db
			.update(pin)
			.set({
				status: "completed",
				completedAt: new Date(),
				completedBy: world.assistant.userId,
			})
			.where(eq(pin.id, complete.id));

		const path = planPinsPath(site.projectId, plan.id);
		const pending = await world.assistant.agent.get(path);
		const all = await world.assistant.agent.get(path).query({ status: "all" });

		expect([pending.status, all.status]).toEqual([200, 200]);
		expect(pending.body).toMatchObject({
			items: [{ id: input.id, status: "pending" }],
		});
		expect(all.body).toMatchObject({
			items: [
				{ id: input.id, status: "pending" },
				{ id: complete.id, status: "completed" },
			],
		});
	});

	test("reads pins kept on the previous revision", async () => {
		const { site, plan, input } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);
		const current = await savePinPlan(
			world,
			site,
			site.unit901,
			site.geral,
			"Planta R01",
		);

		const previousList = await world.manager.agent.get(
			planPinsPath(site.projectId, plan.id),
		);
		const currentList = await world.manager.agent.get(
			planPinsPath(site.projectId, current.id),
		);

		expect([previousList.status, currentList.status]).toEqual([200, 200]);
		expect(previousList.body).toMatchObject({ items: [{ id: input.id }] });
		expect(currentList.body).toEqual({ items: [] });
	});

	test("creating, listing and reading a pin each record my recent use of the project (ADR 0078)", async () => {
		const { site, plan, input } = await pinSite(world);
		const person = world.assistant;
		const mine = and(
			eq(projectUse.projectId, site.projectId),
			eq(projectUse.userId, person.userId),
		);
		const calls = [
			() => createPin(person, site.projectId, input),
			() => person.agent.get(planPinsPath(site.projectId, plan.id)),
			() => person.agent.get(pinPath(site.projectId, input.id)),
		];

		const recorded: number[] = [];
		for (const call of calls) {
			await world.db.delete(projectUse).where(mine);
			expect((await call()).status).toBeLessThan(300);
			recorded.push(await world.db.$count(projectUse, mine));
		}

		expect(recorded).toEqual([1, 1, 1]);
	});

	test("all three routes require a session", async () => {
		const { site, plan, input } = await pinSite(world);
		const anonymous = request(world.server);
		const replies = await Promise.all([
			anonymous.post(pinsPath(site.projectId)).send(input),
			anonymous.get(planPinsPath(site.projectId, plan.id)),
			anonymous.get(pinPath(site.projectId, input.id)),
		]);
		expect(replies.map(({ status }) => status)).toEqual([401, 401, 401]);
	});
});

test("#474: OpenAPI exposes the three pin routes and their response fields", async () => {
	const res = await request(world.server).get("/api/docs/openapi.json");

	expect(res.status).toBe(200);
	const doc = res.body as OpenAPIObject;
	const post = responseSchema(doc, "/api/projects/{id}/pins", "post", "201");
	const list = responseSchema(
		doc,
		"/api/projects/{id}/plans/{planId}/pins",
		"get",
		"200",
	);
	const detail = responseSchema(
		doc,
		"/api/projects/{id}/pins/{pinId}",
		"get",
		"200",
	);

	expect(post).toMatchObject({
		properties: { photos: { type: "array" }, number: { type: "integer" } },
	});
	expect(list).toMatchObject({ properties: { items: { type: "array" } } });
	expect(detail).toMatchObject({
		properties: {
			photos: { type: "array" },
			createdAt: { format: "date-time" },
		},
	});
});

function responseSchema(
	doc: OpenAPIObject,
	path: string,
	method: "get" | "post",
	status: string,
) {
	const response = doc.paths[path]?.[method]?.responses[status];
	const schema =
		response && "content" in response
			? response.content?.["application/json"]?.schema
			: undefined;
	return schema && "$ref" in schema
		? doc.components?.schemas?.[schema.$ref.split("/").at(-1) ?? ""]
		: schema;
}
