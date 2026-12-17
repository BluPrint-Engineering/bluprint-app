import type { OpenAPIObject } from "@nestjs/swagger";
import { and, eq } from "drizzle-orm";
import request from "supertest";
import type { Person } from "../../../test/auth-support";
import { deliver, useFilesWorld } from "../../../test/files-support";
import {
	completePin,
	createdPin,
	deletePin,
	editPin,
	pinPath,
	reopenPin,
} from "../../../test/pins-support";
import { projectUse } from "../../db/schema";

const world = useFilesWorld();

const routes = {
	edit: (person: Person, projectId: string, id: string) =>
		editPin(person, projectId, id, { title: "Rodapé quebrado" }),
	complete: completePin,
	reopen: reopenPin,
	delete: deletePin,
};
const allRoutes = Object.values(routes);

describe("#484: who edits, completes, reopens and deletes a pin", () => {
	test.each(["manager", "assistant", "admin"] as const)(
		"the %s edits, completes and reopens a pin someone else created",
		async (role) => {
			const author = role === "manager" ? world.assistant : world.manager;
			const { site, created } = await createdPin(world, author);
			const person = world[role];

			const edit = await routes.edit(person, site.projectId, created.id);
			const complete = await completePin(person, site.projectId, created.id);
			const reopen = await reopenPin(person, site.projectId, created.id);

			expect([edit.status, complete.status, reopen.status]).toEqual([
				200, 200, 200,
			]);
			expect(complete.body).toMatchObject({ completedBy: person.userId });
			expect(reopen.body).toMatchObject({
				title: "Rodapé quebrado",
				status: "pending",
			});
		},
	);

	test.each([
		{ author: "assistant", deleter: "assistant" },
		{ author: "assistant", deleter: "manager" },
		{ author: "manager", deleter: "admin" },
	] as const)(
		"the $deleter deletes a pin the $author created",
		async ({ author, deleter }) => {
			const { site, created } = await createdPin(world, world[author]);

			const res = await deletePin(world[deleter], site.projectId, created.id);

			expect(res.status).toBe(204);
			expect(
				(await world.manager.agent.get(pinPath(site.projectId, created.id)))
					.status,
			).toBe(404);
		},
	);

	test("an assistant cannot delete a pin someone else created", async () => {
		const { site, created } = await createdPin(world);

		const res = await deletePin(world.assistant, site.projectId, created.id);

		expect(res.status).toBe(403);
		const kept = await world.manager.agent.get(
			pinPath(site.projectId, created.id),
		);
		expect(kept.status).toBe(200);
		expect(kept.body).toEqual(created);
	});

	test.each(["unlinked", "otherAdmin"] as const)(
		"every route answers 404 PROJECT_NOT_FOUND to the %s",
		async (role) => {
			const { site, created } = await createdPin(world);

			const replies = await Promise.all(
				allRoutes.map((route) =>
					route(world[role], site.projectId, created.id),
				),
			);

			for (const reply of replies) {
				expect(reply.status).toBe(404);
				expect(reply.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
			}
		},
	);

	test("every route answers 409 PROJECT_DELIVERED after delivery and leaves the pin as it was", async () => {
		const { site, created } = await createdPin(world);
		await deliver(world, site.projectId);

		const replies = await Promise.all(
			allRoutes.map((route) => route(world.admin, site.projectId, created.id)),
		);

		for (const reply of replies) {
			expect(reply.status).toBe(409);
			expect(reply.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		}
		const kept = await world.admin.agent.get(
			pinPath(site.projectId, created.id),
		);
		expect(kept.body).toEqual(created);
	});

	test("every route answers 404 PIN_NOT_FOUND for a pin of another visible project", async () => {
		const { created } = await createdPin(world);
		const other = await createdPin(world);

		const replies = await Promise.all(
			allRoutes.map((route) =>
				route(world.admin, other.site.projectId, created.id),
			),
		);

		for (const reply of replies) {
			expect(reply.status).toBe(404);
			expect(reply.body).toMatchObject({ code: "PIN_NOT_FOUND" });
		}
	});

	test("every route records my recent use of the project (ADR 0078)", async () => {
		const person = world.assistant;
		const { site, created } = await createdPin(world, person);
		const mine = and(
			eq(projectUse.projectId, site.projectId),
			eq(projectUse.userId, person.userId),
		);

		const recorded: number[] = [];
		for (const route of allRoutes) {
			await world.db.delete(projectUse).where(mine);
			expect(
				(await route(person, site.projectId, created.id)).status,
			).toBeLessThan(300);
			recorded.push(await world.db.$count(projectUse, mine));
		}

		expect(recorded).toEqual([1, 1, 1, 1]);
	});

	test("every route requires a session", async () => {
		const { site, created } = await createdPin(world);
		const anonymous = request(world.server);
		const path = pinPath(site.projectId, created.id);

		const replies = await Promise.all([
			anonymous.patch(path).send({ title: "Rodapé quebrado" }),
			anonymous.post(`${path}/complete`),
			anonymous.post(`${path}/reopen`),
			anonymous.delete(path),
		]);

		expect(replies.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
	});
});

test("#484: OpenAPI documents the four pin change routes with every status they answer below 500", async () => {
	const res = await request(world.server).get("/api/docs/openapi.json");

	expect(res.status).toBe(200);
	const paths = (res.body as OpenAPIObject).paths;
	const pin = paths["/api/projects/{id}/pins/{pinId}"];
	const statuses = (operation?: { responses: object }) =>
		Object.keys(operation?.responses ?? {})
			.filter((status) => Number(status) < 500)
			.sort();

	expect(statuses(pin?.patch)).toEqual(["200", "400", "401", "404", "409"]);
	expect(
		statuses(paths["/api/projects/{id}/pins/{pinId}/complete"]?.post),
	).toEqual(["200", "400", "401", "404", "409"]);
	expect(
		statuses(paths["/api/projects/{id}/pins/{pinId}/reopen"]?.post),
	).toEqual(["200", "400", "401", "404", "409"]);
	expect(statuses(pin?.delete)).toEqual([
		"204",
		"400",
		"401",
		"403",
		"404",
		"409",
	]);
});
