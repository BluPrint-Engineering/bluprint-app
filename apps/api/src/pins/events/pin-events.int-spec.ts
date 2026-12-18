import { putProfilePhoto } from "../../../test/profile-photo-support";
import { deleteAccount } from "../../../test/account-deletion-support";
import {
	createAccount,
	organizationOf,
	PASSWORD,
} from "../../../test/auth-support";
import {
	PIN_COMMENT_MAX_LENGTH,
	type PinEvent,
	pinEventListSchema,
	pinEventSchema,
	pinSchema,
} from "@bluprint/shared";
import { and, eq } from "drizzle-orm";
import type { Person } from "../../../test/auth-support";
import { deliver, newFileId, useFilesWorld } from "../../../test/files-support";
import {
	addKitchen,
	completePin,
	createContractor,
	createdPin,
	createPin,
	deletePin,
	editPin,
	movePin,
	pinPath,
	pinSite,
	reopenPin,
	savePinPlan,
} from "../../../test/pins-support";
import {
	LONG_AGO,
	lastActivity,
	setActivityLongAgo,
} from "../../../test/plans-support";
import { member, pinEvent, projectMember, user } from "../../db/schema";

const world = useFilesWorld();

const eventsPath = (projectId: string, pinId: string) =>
	`${pinPath(projectId, pinId)}/events`;
const commentsPath = (projectId: string, pinId: string) =>
	`${pinPath(projectId, pinId)}/comments`;

async function history(
	person: Person,
	projectId: string,
	pinId: string,
): Promise<PinEvent[]> {
	const res = await person.agent.get(eventsPath(projectId, pinId));
	expect(res.status).toBe(200);
	return pinEventListSchema.parse(res.body).items;
}

describe("#486: pin comments and history", () => {
	test("each successful change writes its line and a refused change writes none", async () => {
		const { site, created } = await createdPin(world, world.assistant);
		const { projectId } = site;
		const pinId = created.id;
		const person = world.assistant;
		const lines = () => history(person, projectId, pinId);
		const types = async () => (await lines()).map((line) => line.type);

		expect(await types()).toEqual([]);

		const completed = await completePin(person, projectId, pinId);
		expect(completed.status).toBe(200);
		const completedPin = pinSchema.parse(completed.body);
		expect(await types()).toEqual(["completed"]);
		expect((await lines())[0]).toMatchObject({
			type: "completed",
			text: null,
			authorId: person.userId,
			authorName: "Assistente Vinculado",
			occurredAt: completedPin.updatedAt,
		});
		expect(completedPin.completedAt).toBe(completedPin.updatedAt);

		expect((await completePin(person, projectId, pinId)).status).toBe(200);
		expect(await types()).toEqual(["completed"]);

		expect((await reopenPin(person, projectId, pinId)).status).toBe(200);
		expect(await types()).toEqual(["completed", "reopened"]);

		expect(
			(await editPin(person, projectId, pinId, { title: "Infiltração" }))
				.status,
		).toBe(200);
		expect(await types()).toEqual(["completed", "reopened", "edited"]);

		expect(
			(await editPin(person, projectId, pinId, { title: "Infiltração" }))
				.status,
		).toBe(200);
		expect(await types()).toEqual(["completed", "reopened", "edited"]);

		const roomId = await addKitchen(world, projectId, site.unit901);
		expect((await editPin(person, projectId, pinId, { roomId })).status).toBe(
			200,
		);
		expect(await types()).toEqual([
			"completed",
			"reopened",
			"edited",
			"edited",
		]);

		const contractorId = await createContractor(
			world,
			projectId,
			site.hidraulica,
		);
		const assigned = await editPin(person, projectId, pinId, { contractorId });
		expect(assigned.status).toBe(200);
		expect((await types()).at(-1)).toBe("contractor_changed");
		expect((await lines()).at(-1)?.occurredAt).toBe(
			pinSchema.parse(assigned.body).updatedAt,
		);

		const both = await editPin(person, projectId, pinId, {
			title: "Infiltração no teto",
			contractorId: null,
		});
		expect(both.status).toBe(200);
		expect((await types()).slice(-2)).toEqual(["edited", "contractor_changed"]);

		const otherTrade = await createContractor(
			world,
			projectId,
			site.eletrica,
			"Elétrica Sul",
		);
		const beforeRefusal = await types();
		const refused = await editPin(person, projectId, pinId, {
			contractorId: otherTrade,
		});
		expect(refused.status).toBe(409);
		expect(refused.body).toMatchObject({ code: "PIN_CONTRACTOR_INVALID" });
		expect(await types()).toEqual(beforeRefusal);
		expect(
			pinSchema.parse((await person.agent.get(pinPath(projectId, pinId))).body)
				.contractorId,
		).toBeNull();

		const parked = pinSchema.parse(
			(await person.agent.get(pinPath(projectId, pinId))).body,
		);
		expect(
			(
				await movePin(person, projectId, pinId, {
					planId: parked.planId,
					x: parked.x,
					y: parked.y,
				})
			).status,
		).toBe(200);
		expect(await types()).toEqual(beforeRefusal);

		const plumbing = await savePinPlan(
			world,
			site,
			site.unit901,
			site.hidraulica,
			"Hidráulica R00",
		);
		const moved = await movePin(person, projectId, pinId, {
			planId: plumbing.id,
			x: 0.2,
			y: 0.4,
		});
		expect(moved.status).toBe(200);
		expect((await types()).at(-1)).toBe("moved");
		expect((await lines()).at(-1)?.text).toBeNull();
		expect((await lines()).at(-1)?.occurredAt).toBe(
			pinSchema.parse(moved.body).updatedAt,
		);

		const electrical = await savePinPlan(
			world,
			site,
			site.unit901,
			site.eletrica,
			"Elétrica R00",
		);
		const blocked = await movePin(person, projectId, pinId, {
			planId: electrical.id,
			x: 0.3,
			y: 0.3,
		});
		expect(blocked.status).toBe(409);
		expect(blocked.body).toMatchObject({ code: "PIN_MOVE_INVALID" });
		expect((await types()).at(-1)).toBe("moved");
	});

	test("stores a trimmed comment of 1 to 500 characters and refuses an empty one", async () => {
		const { site, created } = await createdPin(world);
		const { projectId } = site;
		const pinId = created.id;
		const post = (text: string) =>
			world.manager.agent.post(commentsPath(projectId, pinId)).send({ text });

		for (const text of ["", "   ", "a".repeat(PIN_COMMENT_MAX_LENGTH + 1)]) {
			const refused = await post(text);
			expect(refused.status).toBe(400);
			expect(refused.body).toMatchObject({ code: "VALIDATION_FAILED" });
		}
		expect(await history(world.manager, projectId, pinId)).toEqual([]);

		await setActivityLongAgo(world, projectId);
		const sent = "  A Wack vem na quinta.  ";
		const createdComment = await post(sent);
		expect(createdComment.status).toBe(201);
		const comment = pinEventSchema.parse(createdComment.body);
		expect(comment).toMatchObject({
			type: "comment",
			text: "A Wack vem na quinta.",
			authorId: world.manager.userId,
			authorName: "Gerente Vinculada",
		});
		expect(
			pinSchema.parse(
				(await world.manager.agent.get(pinPath(projectId, pinId))).body,
			).updatedAt,
		).toBe(created.updatedAt);
		expect((await lastActivity(world, projectId)).getTime()).toBeGreaterThan(
			LONG_AGO.getTime(),
		);

		const full = "b".repeat(PIN_COMMENT_MAX_LENGTH);
		expect((await post(full)).status).toBe(201);
		const items = await history(world.manager, projectId, pinId);
		expect(items.map((item) => item.text)).toEqual([
			"A Wack vem na quinta.",
			full,
		]);
		expect(items.map((item) => item.type)).toEqual(["comment", "comment"]);
	});

	test.each(["manager", "assistant", "admin"] as const)(
		"the %s comments and reads, and the admin has no project role",
		async (role) => {
			const { site, created } = await createdPin(world);
			if (role === "admin") {
				const [membership] = await world.db
					.select({ id: projectMember.id })
					.from(projectMember)
					.where(
						and(
							eq(projectMember.projectId, site.projectId),
							eq(projectMember.userId, world.admin.userId),
						),
					);
				expect(membership).toBeUndefined();
			}

			const person = world[role];
			const posted = await person.agent
				.post(commentsPath(site.projectId, created.id))
				.send({ text: "Visto no local." });
			const listed = await person.agent.get(
				eventsPath(site.projectId, created.id),
			);

			expect(posted.status).toBe(201);
			expect(listed.status).toBe(200);
			expect(pinEventListSchema.parse(listed.body).items).toMatchObject([
				{ type: "comment", text: "Visto no local.", authorId: person.userId },
			]);
		},
	);

	test.each(["unlinked", "otherAdmin"] as const)(
		"hides comments and the list for %s",
		async (role) => {
			const { site, created } = await createdPin(world);
			const person = world[role];
			const posted = await person.agent
				.post(commentsPath(site.projectId, created.id))
				.send({ text: "Não devia entrar." });
			const listed = await person.agent.get(
				eventsPath(site.projectId, created.id),
			);

			expect(posted.status).toBe(404);
			expect(listed.status).toBe(404);
			expect(posted.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
			expect(listed.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
			expect(await history(world.manager, site.projectId, created.id)).toEqual(
				[],
			);
		},
	);

	test("a delivered project refuses a comment and still lists events", async () => {
		const { site, created } = await createdPin(world);
		expect(
			(
				await world.manager.agent
					.post(commentsPath(site.projectId, created.id))
					.send({ text: "Antes da entrega." })
			).status,
		).toBe(201);
		await deliver(world, site.projectId);

		const posted = await world.admin.agent
			.post(commentsPath(site.projectId, created.id))
			.send({ text: "Depois da entrega." });
		const listed = await world.admin.agent.get(
			eventsPath(site.projectId, created.id),
		);

		expect(posted.status).toBe(409);
		expect(posted.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		expect(listed.status).toBe(200);
		expect(pinEventListSchema.parse(listed.body).items).toMatchObject([
			{ text: "Antes da entrega." },
		]);
	});

	test("deleting the pin removes its events", async () => {
		const { site, created } = await createdPin(world);
		expect(
			(
				await world.manager.agent
					.post(commentsPath(site.projectId, created.id))
					.send({ text: "Sai junto." })
			).status,
		).toBe(201);
		expect(
			(await deletePin(world.manager, site.projectId, created.id)).status,
		).toBe(204);

		const rows = await world.db
			.select({ id: pinEvent.id })
			.from(pinEvent)
			.where(eq(pinEvent.pinId, created.id));
		expect(rows).toEqual([]);
		expect(
			(await world.manager.agent.get(eventsPath(site.projectId, created.id)))
				.status,
		).toBe(404);
	});

	test("a pin of another project is not found", async () => {
		const { site, created } = await createdPin(world);
		const other = await pinSite(world);
		expect(
			(await createPin(world.manager, other.site.projectId, other.input))
				.status,
		).toBe(201);
		const missing = await newFileId(world);

		const foreign = await world.admin.agent.get(
			eventsPath(other.site.projectId, created.id),
		);
		const absent = await world.admin.agent.get(
			eventsPath(site.projectId, missing),
		);

		expect(foreign.status).toBe(404);
		expect(foreign.body).toMatchObject({ code: "PIN_NOT_FOUND" });
		expect(absent.status).toBe(404);
		expect(absent.body).toMatchObject({ code: "PIN_NOT_FOUND" });
	});
});

test("#589: a pin event retains no author name or photo after account deletion", async () => {
	const { site, created } = await createdPin(world, world.assistant);
	const leaving = await createAccount(world.server, "Assistente Que Sai");
	try {
		await world.db.insert(member).values({
			organizationId: await organizationOf(world.db, world.admin.userId),
			userId: leaving.userId,
			role: "assistant",
		});
		await world.db.insert(projectMember).values({
			projectId: site.projectId,
			userId: leaving.userId,
			role: "assistant",
		});
		const image = await putProfilePhoto(leaving, "Assistente Que Sai");
		const posted = await leaving.agent
			.post(commentsPath(site.projectId, created.id))
			.send({ text: "Verificar vedação" });
		expect(posted.status).toBe(201);
		expect(
			(await history(world.manager, site.projectId, created.id))[0],
		).toMatchObject({ authorName: "Assistente Que Sai", authorImage: image });
		expect((await deleteAccount(leaving, PASSWORD)).status).toBe(204);
		expect(
			(await history(world.manager, site.projectId, created.id))[0],
		).toMatchObject({ authorName: null, authorImage: null });
	} finally {
		await world.db.delete(user).where(eq(user.id, leaving.userId));
	}
});
