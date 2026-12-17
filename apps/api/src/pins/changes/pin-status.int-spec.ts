import { pinSchema } from "@bluprint/shared";
import { useFilesWorld } from "../../../test/files-support";
import {
	completePin,
	createdPin,
	pinPath,
	planPinsPath,
	reopenPin,
} from "../../../test/pins-support";
import {
	lastActivity,
	LONG_AGO,
	setActivityLongAgo,
} from "../../../test/plans-support";

const world = useFilesWorld();

describe("#484: completing and reopening a pin", () => {
	test("completing records who and when, and completing again answers the same pin without writes", async () => {
		const { site, plan, created } = await createdPin(world);

		const first = await completePin(
			world.assistant,
			site.projectId,
			created.id,
		);

		expect(first.status).toBe(200);
		const completed = pinSchema.parse(first.body);
		expect(completed).toMatchObject({
			status: "completed",
			completedBy: world.assistant.userId,
			completedAt: completed.updatedAt,
			title: created.title,
			photos: created.photos,
		});
		expect(completed.updatedAt > created.updatedAt).toBe(true);
		expect(await lastActivity(world, site.projectId)).toEqual(
			new Date(completed.updatedAt),
		);
		await setActivityLongAgo(world, site.projectId);

		const again = await completePin(world.manager, site.projectId, created.id);

		expect(again.status).toBe(200);
		expect(again.body).toEqual(first.body);
		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);
		const pending = await world.manager.agent.get(
			planPinsPath(site.projectId, plan.id),
		);
		expect(pending.body).toEqual({ items: [] });
	});

	test("reopening clears who completed and when, and reopening again changes nothing", async () => {
		const { site, created } = await createdPin(world);
		const done = await completePin(world.manager, site.projectId, created.id);
		expect(done.status).toBe(200);
		const completed = pinSchema.parse(done.body);

		const reopen = await reopenPin(world.assistant, site.projectId, created.id);

		expect(reopen.status).toBe(200);
		const reopened = pinSchema.parse(reopen.body);
		expect(reopened).toMatchObject({
			status: "pending",
			completedBy: null,
			completedAt: null,
		});
		expect(reopened.updatedAt > completed.updatedAt).toBe(true);
		await setActivityLongAgo(world, site.projectId);

		const again = await reopenPin(world.manager, site.projectId, created.id);
		const detail = await world.manager.agent.get(
			pinPath(site.projectId, created.id),
		);

		expect(again.status).toBe(200);
		expect(again.body).toEqual(reopen.body);
		expect(detail.body).toEqual(reopen.body);
		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);
	});
});
