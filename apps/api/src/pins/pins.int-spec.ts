import { type Pin, pinSchema } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import { useFilesWorld } from "../../test/files-support";
import {
	createPin,
	pinInput,
	pinPath,
	pinPhotoInput,
	pinSite,
	planPinsPath,
	savePinPlan,
} from "../../test/pins-support";
import {
	contentMarks,
	lastActivity,
	LONG_AGO,
	setActivityLongAgo,
} from "../../test/plans-support";
import { location, pin, pinNumber, pinPhoto, project } from "../db/schema";

const world = useFilesWorld();

describe("#474: creating and reading pins", () => {
	test("returns coordinates, author, and ordered photos on creation and detail", async () => {
		const { site, input } = await pinSite(world);
		input.photos.push(await pinPhotoInput(world, site.projectId));
		input.photos.push(await pinPhotoInput(world, site.projectId));

		const post = await createPin(world.manager, site.projectId, input);
		const get = await world.assistant.agent.get(
			pinPath(site.projectId, input.id),
		);

		expect(post.status).toBe(201);
		expect(get.status).toBe(200);
		const { createdAt, updatedAt, ...detail } = pinSchema.parse(get.body);
		expect(updatedAt).toBe(createdAt);
		expect(detail).toEqual({
			id: input.id,
			projectId: site.projectId,
			planId: input.planId,
			locationId: site.unit901,
			number: 1,
			disciplineId: site.hidraulica,
			roomId: null,
			contractorId: null,
			title: "Vazamento no rodapé",
			description: "Umidade junto à saída de água.",
			x: 0.372861,
			y: 0.62,
			status: "pending",
			createdBy: world.manager.userId,
			completedBy: null,
			completedAt: null,
			photos: input.photos.map((photo, position) => ({ ...photo, position })),
		});
		expect(post.body).toEqual(get.body);
	});

	test("simultaneous replays answer the same pin and do not consume a number or update activity", async () => {
		const { site, input, plan } = await pinSite(world);

		const [first, second] = await Promise.all([
			createPin(world.manager, site.projectId, input),
			createPin(world.manager, site.projectId, input),
		]);
		expect([first.status, second.status]).toEqual([201, 201]);
		expect(second.body).toEqual(first.body);
		await setActivityLongAgo(world, site.projectId);

		const replay = await createPin(world.manager, site.projectId, input);
		expect(replay.status).toBe(201);
		expect(replay.body).toEqual(first.body);
		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);

		const next = await createPin(
			world.manager,
			site.projectId,
			await pinInput(world, site.projectId, plan.id, site.hidraulica),
		);
		expect(next.status).toBe(201);
		expect(next.body).toMatchObject({ number: 2 });
	});

	test("advances numbering across plans of one location, not across locations or back after deletion", async () => {
		const { site, input } = await pinSite(world);
		const electrical = await savePinPlan(
			world,
			site,
			site.unit901,
			site.eletrica,
		);
		const nextDoor = await savePinPlan(
			world,
			site,
			site.unit902,
			site.eletrica,
		);
		const first = await createPin(world.manager, site.projectId, input);
		expect(first.status).toBe(201);
		await world.db.delete(pin).where(eq(pin.id, input.id));

		const second = await createPin(
			world.manager,
			site.projectId,
			await pinInput(world, site.projectId, electrical.id),
		);
		const neighbor = await createPin(
			world.manager,
			site.projectId,
			await pinInput(world, site.projectId, nextDoor.id),
		);

		expect([second.status, neighbor.status]).toEqual([201, 201]);
		expect(second.body).toMatchObject({ number: 2, locationId: site.unit901 });
		expect(neighbor.body).toMatchObject({
			number: 1,
			locationId: site.unit902,
		});
	});

	test("refuses simultaneous uses of one id across two projects", async () => {
		const left = await pinSite(world);
		const right = await pinSite(world);
		const [a, b] = await Promise.all([
			createPin(world.manager, left.site.projectId, left.input),
			createPin(world.manager, right.site.projectId, {
				...right.input,
				id: left.input.id,
			}),
		]);

		expect([a.status, b.status].sort()).toEqual([201, 409]);
		expect((a.status === 409 ? a : b).body).toMatchObject({
			code: "PIN_ID_TAKEN",
		});
		const loser = a.status === 409 ? left : right;
		const listed = await world.manager.agent.get(
			planPinsPath(loser.site.projectId, loser.plan.id),
		);
		expect(listed.status).toBe(200);
		expect(listed.body).toEqual({ items: [] });
	});

	test("marks the location and sets activity to the pin creation time", async () => {
		const { site, input } = await pinSite(world);
		await world.db
			.update(location)
			.set({ contentAt: null })
			.where(eq(location.id, site.unit901));
		await setActivityLongAgo(world, site.projectId);

		const post = await createPin(world.manager, site.projectId, input);

		expect(post.status).toBe(201);
		const created = post.body as Pin;
		expect(await lastActivity(world, site.projectId)).toEqual(
			new Date(created.createdAt),
		);
		expect(await contentMarks(world, [site.unit901])).toEqual({
			[site.unit901]: true,
		});
	});

	test("removing the owning project cascades to its pins, photos and counters", async () => {
		const { site, input } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);

		await world.db.delete(project).where(eq(project.id, site.projectId));

		const counts = await Promise.all([
			world.db.$count(pin, eq(pin.projectId, site.projectId)),
			world.db.$count(pinPhoto, eq(pinPhoto.projectId, site.projectId)),
			world.db.$count(pinNumber, eq(pinNumber.projectId, site.projectId)),
		]);
		expect(counts).toEqual([0, 0, 0]);
	});

	test("a rejected photo id rolls back the pin and its number", async () => {
		const { site, input, plan } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);
		const fresh = await pinInput(
			world,
			site.projectId,
			plan.id,
			site.hidraulica,
		);
		const rejected = await createPin(world.manager, site.projectId, {
			...fresh,
			photos: input.photos,
		});

		expect(rejected.status).toBe(409);
		expect(rejected.body).toMatchObject({ code: "PIN_PHOTO_ID_TAKEN" });
		expect(
			(await world.manager.agent.get(pinPath(site.projectId, fresh.id))).status,
		).toBe(404);
		const next = await createPin(world.manager, site.projectId, fresh);
		expect(next.status).toBe(201);
		expect(next.body).toMatchObject({ number: 2 });
	});
});
