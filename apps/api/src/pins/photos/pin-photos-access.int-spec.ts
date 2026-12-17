import { pinSchema } from "@bluprint/shared";
import type { OpenAPIObject } from "@nestjs/swagger";
import request from "supertest";
import type { Person } from "../../../test/auth-support";
import { deliver, useFilesWorld } from "../../../test/files-support";
import {
	addPhoto,
	deletePhoto,
	replacePhoto,
	rotatePhoto,
	turnablePhoto,
	turnablePin,
} from "../../../test/pin-photos-support";
import { pinPath } from "../../../test/pins-support";

const world = useFilesWorld();

describe("#455: who changes the photos of a saved pin", () => {
	test.each(["manager", "assistant", "admin"] as const)(
		"the %s adds, rotates and replaces a photo of a pin someone else created",
		async (role) => {
			const author = role === "manager" ? world.assistant : world.manager;
			const { site, created } = await turnablePin(world, author);
			const person = world[role];
			const [photo] = created.photos;
			const added = await turnablePhoto(world, site.projectId);
			const replacement = await turnablePhoto(world, site.projectId);

			const replies = [
				await addPhoto(person, site.projectId, created.id, added),
				await rotatePhoto(person, site.projectId, created.id, photo!.id, 2),
				await replacePhoto(person, site.projectId, created.id, added.id, {
					fileId: replacement.fileId,
					thumbnailId: replacement.thumbnailId,
				}),
			];

			expect(replies.map(({ status }) => status)).toEqual([201, 200, 200]);
		},
	);

	test.each([
		{ author: "assistant", deleter: "assistant" },
		{ author: "assistant", deleter: "manager" },
		{ author: "manager", deleter: "admin" },
	] as const)(
		"the $deleter deletes a photo of a pin the $author created",
		async ({ author, deleter }) => {
			const { site, created } = await turnablePin(world, world[author]);
			await addPhoto(
				world[author],
				site.projectId,
				created.id,
				await turnablePhoto(world, site.projectId),
			);

			const res = await deletePhoto(
				world[deleter],
				site.projectId,
				created.id,
				created.photos[0]!.id,
			);

			expect(res.status).toBe(200);
		},
	);

	test("an assistant who did not create the pin adds a photo but cannot delete one", async () => {
		const { site, created } = await turnablePin(world, world.manager);
		const added = await turnablePhoto(world, site.projectId);

		const add = await addPhoto(
			world.assistant,
			site.projectId,
			created.id,
			added,
		);
		const remove = await deletePhoto(
			world.assistant,
			site.projectId,
			created.id,
			added.id,
		);

		expect(add.status).toBe(201);
		expect(remove.status).toBe(403);
		const kept = await world.manager.agent.get(
			pinPath(site.projectId, created.id),
		);
		expect(pinSchema.parse(kept.body).photos).toHaveLength(2);
	});

	test("a person with no access to the project gets 404 PROJECT_NOT_FOUND", async () => {
		const { site, created } = await turnablePin(world);

		const res = await rotatePhoto(
			world.otherAdmin,
			site.projectId,
			created.id,
			created.photos[0]!.id,
			1,
		);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
	});

	test("every route answers 409 PROJECT_DELIVERED after delivery and leaves the photos as they were", async () => {
		const { site, created } = await turnablePin(world);
		const photo = created.photos[0]!;
		const next = await turnablePhoto(world, site.projectId);
		await deliver(world, site.projectId);
		const routes: Array<(person: Person) => Promise<request.Response>> = [
			(person) => addPhoto(person, site.projectId, created.id, next),
			(person) => rotatePhoto(person, site.projectId, created.id, photo.id, 1),
			(person) =>
				replacePhoto(person, site.projectId, created.id, photo.id, next),
			(person) => deletePhoto(person, site.projectId, created.id, photo.id),
		];

		const replies = await Promise.all(
			routes.map((route) => route(world.admin)),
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
		const { created } = await turnablePin(world);
		const other = await turnablePin(world);
		const photo = created.photos[0]!;
		const next = await turnablePhoto(world, other.site.projectId);
		const projectId = other.site.projectId;

		const replies = await Promise.all([
			addPhoto(world.admin, projectId, created.id, next),
			rotatePhoto(world.admin, projectId, created.id, photo.id, 1),
			replacePhoto(world.admin, projectId, created.id, photo.id, next),
			deletePhoto(world.admin, projectId, created.id, photo.id),
		]);

		for (const reply of replies) {
			expect(reply.status).toBe(404);
			expect(reply.body).toMatchObject({ code: "PIN_NOT_FOUND" });
		}
	});

	test("every route requires a session", async () => {
		const { site, created } = await turnablePin(world);
		const anonymous = request(world.server);
		const base = `${pinPath(site.projectId, created.id)}/photos`;
		const photo = created.photos[0]!.id;

		const replies = await Promise.all([
			anonymous.post(base).send({}),
			anonymous.post(`${base}/${photo}/rotate`).send({ quarterTurns: 1 }),
			anonymous.post(`${base}/${photo}/replace`).send({}),
			anonymous.delete(`${base}/${photo}`),
		]);

		expect(replies.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
	});
});

test("#455: OpenAPI documents the four photo routes with every status they answer below 500", async () => {
	const res = await request(world.server).get("/api/docs/openapi.json");

	const paths = (res.body as OpenAPIObject).paths;
	const base = "/api/projects/{id}/pins/{pinId}/photos";
	const statuses = (operation?: { responses: object }) =>
		Object.keys(operation?.responses ?? {})
			.filter((status) => Number(status) < 500)
			.sort();

	expect(statuses(paths[base]?.post)).toEqual([
		"201",
		"400",
		"401",
		"404",
		"409",
	]);
	expect(statuses(paths[`${base}/{photoId}/rotate`]?.post)).toEqual([
		"200",
		"400",
		"401",
		"404",
		"409",
	]);
	expect(statuses(paths[`${base}/{photoId}/replace`]?.post)).toEqual([
		"200",
		"400",
		"401",
		"404",
		"409",
	]);
	expect(statuses(paths[`${base}/{photoId}`]?.delete)).toEqual([
		"200",
		"400",
		"401",
		"403",
		"404",
		"409",
	]);
});
