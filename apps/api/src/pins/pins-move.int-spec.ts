import { type Pin, pinSchema } from "@bluprint/shared";
import { deliver, useFilesWorld } from "../../test/files-support";
import {
	createPin,
	movePin,
	pinInput,
	pinPath,
	pinSite,
	savePinPlan,
} from "../../test/pins-support";
import {
	lastActivity,
	LONG_AGO,
	setActivityLongAgo,
} from "../../test/plans-support";

const world = useFilesWorld();

describe("#485: moving a pin", () => {
	test("keeps the pin and refuses another discipline or location", async () => {
		const { site, plan, input } = await pinSite(world);
		const created = await createPin(world.manager, site.projectId, input);
		expect(created.status).toBe(201);
		const before = pinSchema.parse(created.body);

		const plumbing = await savePinPlan(
			world,
			site,
			site.unit901,
			site.hidraulica,
			"Hidráulica R00",
		);
		const electrical = await savePinPlan(
			world,
			site,
			site.unit901,
			site.eletrica,
			"Elétrica R00",
		);
		const otherUnit = await savePinPlan(
			world,
			site,
			site.unit902,
			site.hidraulica,
			"Hidráulica 902",
		);
		await setActivityLongAgo(world, site.projectId);

		const refused = await Promise.all([
			movePin(world.assistant, site.projectId, input.id, {
				planId: electrical.id,
				x: 0.2,
				y: 0.3,
			}),
			movePin(world.admin, site.projectId, input.id, {
				planId: otherUnit.id,
				x: 0.4,
				y: 0.5,
			}),
		]);
		for (const reply of refused) {
			expect(reply.status).toBe(409);
			expect(reply.body).toMatchObject({ code: "PIN_MOVE_INVALID" });
		}
		expect(await readPin(site.projectId, input.id)).toEqual(before);
		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);

		const moved = await movePin(world.assistant, site.projectId, input.id, {
			planId: plumbing.id,
			x: 0.81,
			y: 0.17,
		});
		expect(moved.status).toBe(200);
		const after = pinSchema.parse(moved.body);
		expect(after).toEqual({
			...before,
			planId: plumbing.id,
			x: 0.81,
			y: 0.17,
			updatedAt: after.updatedAt,
		});
		expect(after.updatedAt > before.updatedAt).toBe(true);
		expect(await readPin(site.projectId, input.id)).toEqual(after);
		expect(await lastActivity(world, site.projectId)).not.toEqual(LONG_AGO);

		const next = await createPin(
			world.manager,
			site.projectId,
			await pinInput(world, site.projectId, plan.id, site.hidraulica),
		);
		expect(next.status).toBe(201);
		expect(next.body).toMatchObject({ number: 2 });
	});

	test("moves back to the previous plan and point, including a previous revision", async () => {
		const { site, plan } = await pinSite(world);
		const previous = await savePinPlan(
			world,
			site,
			site.unit901,
			site.hidraulica,
			"Hidráulica R00",
		);
		const input = await pinInput(world, site.projectId, previous.id);
		const created = await createPin(world.manager, site.projectId, input);
		expect(created.status).toBe(201);
		const origin = pinSchema.parse(created.body);
		expect(origin).toMatchObject({
			planId: previous.id,
			number: 1,
			disciplineId: site.hidraulica,
		});

		const current = await savePinPlan(
			world,
			site,
			site.unit901,
			site.hidraulica,
			"Hidráulica R01",
		);
		const forward = await movePin(world.manager, site.projectId, input.id, {
			planId: current.id,
			x: 0.15,
			y: 0.85,
		});
		expect(forward.status).toBe(200);
		expect(forward.body).toMatchObject({
			planId: current.id,
			x: 0.15,
			y: 0.85,
			number: origin.number,
			createdAt: origin.createdAt,
			createdBy: origin.createdBy,
		});

		const back = await movePin(world.admin, site.projectId, input.id, {
			planId: origin.planId,
			x: origin.x,
			y: origin.y,
		});
		expect(back.status).toBe(200);
		const restored = pinSchema.parse(back.body);
		expect(restored).toEqual({ ...origin, updatedAt: restored.updatedAt });
		expect(await readPin(site.projectId, input.id)).toEqual(restored);

		const toGeneral = await movePin(world.manager, site.projectId, input.id, {
			planId: plan.id,
			x: 0.33,
			y: 0.44,
		});
		expect(toGeneral.status).toBe(200);
		expect(toGeneral.body).toMatchObject({
			planId: plan.id,
			disciplineId: site.hidraulica,
			number: origin.number,
			x: 0.33,
			y: 0.44,
		});

		const repeat = await movePin(world.assistant, site.projectId, input.id, {
			planId: plan.id,
			x: 0.33,
			y: 0.44,
		});
		expect(repeat.status).toBe(200);
		expect(repeat.body).toEqual(toGeneral.body);
		await setActivityLongAgo(world, site.projectId);
		const again = await movePin(world.manager, site.projectId, input.id, {
			planId: plan.id,
			x: 0.33,
			y: 0.44,
		});
		expect(again.body).toEqual(toGeneral.body);
		expect(await lastActivity(world, site.projectId)).toEqual(LONG_AGO);
	});

	test.each(["assistant", "admin"] as const)(
		"the %s moves a pin, including an admin with no project role",
		async (role) => {
			const { site, input } = await pinSite(world);
			expect(
				(await createPin(world.manager, site.projectId, input)).status,
			).toBe(201);

			const moved = await movePin(world[role], site.projectId, input.id, {
				planId: input.planId,
				x: 0.5,
				y: 0.5,
			});

			expect(moved.status).toBe(200);
			expect(moved.body).toMatchObject({ x: 0.5, y: 0.5, number: 1 });
		},
	);

	test("hides the route from who cannot see the project and refuses a delivered one", async () => {
		const { site, input } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);
		const place = { planId: input.planId, x: 0.2, y: 0.2 };

		const hidden = await movePin(
			world.unlinked,
			site.projectId,
			input.id,
			place,
		);
		expect(hidden.status).toBe(404);
		expect(hidden.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });

		await deliver(world, site.projectId);
		const closed = await movePin(world.admin, site.projectId, input.id, {
			planId: input.planId,
			x: 0.9,
			y: 0.9,
		});
		expect(closed.status).toBe(409);
		expect(closed.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		expect(await readPin(site.projectId, input.id)).toMatchObject({
			x: input.x,
			y: input.y,
		});
	});

	test("answers not found for a pin or plan outside the project", async () => {
		const { site, input } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);
		const other = await pinSite(world);
		const missingPin = "019b0000-0000-7000-8000-000000000001";

		const pinReply = await movePin(world.manager, site.projectId, missingPin, {
			planId: input.planId,
			x: 0.1,
			y: 0.1,
		});
		const planReply = await movePin(world.manager, site.projectId, input.id, {
			planId: other.plan.id,
			x: 0.1,
			y: 0.1,
		});
		const unknownPlan = await movePin(world.manager, site.projectId, input.id, {
			planId: "019b0000-0000-7000-8000-000000000002",
			x: 0.1,
			y: 0.1,
		});

		expect(pinReply.status).toBe(404);
		expect(pinReply.body).toMatchObject({ code: "PIN_NOT_FOUND" });
		expect([planReply.status, unknownPlan.status]).toEqual([404, 404]);
		expect(planReply.body).toMatchObject({ code: "PLAN_NOT_FOUND" });
		expect(unknownPlan.body).toMatchObject({ code: "PLAN_NOT_FOUND" });
	});

	test("rejects a point outside the plan", async () => {
		const { site, input } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);

		const reply = await movePin(world.manager, site.projectId, input.id, {
			planId: input.planId,
			x: 1.2,
			y: 0.2,
		});

		expect(reply.status).toBe(400);
		expect(reply.body).toMatchObject({ code: "VALIDATION_FAILED" });
	});

	async function readPin(projectId: string, pinId: string): Promise<Pin> {
		const reply = await world.manager.agent.get(pinPath(projectId, pinId));
		expect(reply.status).toBe(200);
		return pinSchema.parse(reply.body);
	}
});
