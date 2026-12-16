import { inArray, sql } from "drizzle-orm";
import request from "supertest";
import { member } from "../db/schema";
import {
	joinOrganization,
	organizationOf,
	Person,
} from "../../test/auth-support";
import {
	db,
	defaultRoleOf,
	expectProblem,
	makeAdmin,
	PEOPLE,
	signUps,
	usePeopleApp,
} from "../../test/people-support";

let ana: Person;
let bruno: Person;
let carla: Person;

usePeopleApp();

beforeAll(async () => {
	ana = await signUps.add("Ana Admin");
	bruno = await signUps.add("Bruno Admin");
	carla = await signUps.add("Carla Admin");

	const organizationId = await organizationOf(db, ana.userId);
	for (const person of [bruno, carla]) {
		await joinOrganization(db, person, organizationId, "manager");
		await makeAdmin(person.userId);
	}
});

async function backendsQueuedBehind(holder: number): Promise<number> {
	const { rows } = await db.execute<{ queued: number }>(sql`
		with direct as (
			select pid from pg_stat_activity where ${holder} = any(pg_blocking_pids(pid))
		)
		select count(*)::int as queued from pg_stat_activity
		where pid in (select pid from direct)
			or pg_blocking_pids(pid) && array(select pid from direct)
	`);
	return rows[0]!.queued;
}

async function untilQueuedBehind(holder: number, count: number): Promise<void> {
	if ((await backendsQueuedBehind(holder)) >= count) return;
	return untilQueuedBehind(holder, count);
}

describe("DELETE /api/organization/people/:userId between admins", () => {
	test("refuses an admin removing themself with 409 CANNOT_REMOVE_SELF", async () => {
		expectProblem(
			await ana.agent.delete(`${PEOPLE}/${ana.userId}`),
			409,
			"CANNOT_REMOVE_SELF",
		);
		expect(await defaultRoleOf(ana.userId)).toBe("admin");
	});

	test("lets one admin remove another", async () => {
		const res = await ana.agent.delete(`${PEOPLE}/${bruno.userId}`);

		expect(res.status).toBe(204);
		expect(await defaultRoleOf(bruno.userId)).toBeUndefined();
		expect(await defaultRoleOf(ana.userId)).toBe("admin");
	});

	test("of two admins removing each other at once, removes one and refuses the other with 403", async () => {
		const attempts: Promise<request.Response>[] = [];

		await db.transaction(async (tx) => {
			await tx
				.select({ id: member.id })
				.from(member)
				.where(inArray(member.userId, [ana.userId, carla.userId]))
				.for("update");
			const { rows } = await tx.execute<{ pid: number }>(
				sql`select pg_backend_pid() as pid`,
			);

			attempts.push(
				Promise.resolve(ana.agent.delete(`${PEOPLE}/${carla.userId}`)),
				Promise.resolve(carla.agent.delete(`${PEOPLE}/${ana.userId}`)),
			);
			await untilQueuedBehind(rows[0]!.pid, 2);
		});
		const statuses = (await Promise.all(attempts)).map(({ status }) => status);

		expect(statuses.toSorted()).toEqual([204, 403]);
		const admins = await db
			.select({ userId: member.userId })
			.from(member)
			.where(inArray(member.userId, [ana.userId, carla.userId]));
		expect(admins).toHaveLength(1);
	});
});
