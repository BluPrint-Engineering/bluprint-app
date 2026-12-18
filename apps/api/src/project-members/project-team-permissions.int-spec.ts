import { problemDetailsSchema, teamMemberSchema } from "@bluprint/shared";
import {
	createProject,
	link,
	membershipsOf,
	teamOf,
	teamPath,
	useTeamWorld,
} from "../../test/project-team-support";

const world = useTeamWorld({
	rafael: { name: "Rafael Souza", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	diego: { name: "Diego Prado", seat: "manager" },
	elisa: { name: "Elisa Ramos", seat: "assistant" },
});

function expectForbidden(res: { status: number; body: unknown }) {
	expect(res.status).toBe(403);
	expect(problemDetailsSchema.parse(res.body).code).toBe("FORBIDDEN");
}

describe("PUT /api/projects/:id/team/:userId", () => {
	test("the admin puts a person with no membership on the team as manager", async () => {
		const { rafael, carla } = world.people;
		const projectId = await createProject(rafael);

		const res = await rafael.agent
			.put(teamPath(projectId, carla.userId))
			.send({ role: "manager" });

		expect(res.status).toBe(200);
		expect(teamMemberSchema.parse(res.body)).toEqual({
			userId: carla.userId,
			name: "Carla Mendes",
			image: null,
			role: "manager",
		});
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: carla.userId, role: "manager" },
		]);
	});

	test("the admin changes a manager to assistant", async () => {
		const { rafael, carla } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [[carla, "manager"]]);

		const res = await rafael.agent
			.put(teamPath(projectId, carla.userId))
			.send({ role: "assistant" });

		expect(res.status).toBe(200);
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: carla.userId, role: "assistant" },
		]);
	});

	test("a manager puts a person with no membership on the team as assistant", async () => {
		const { rafael, carla, elisa } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [[carla, "manager"]]);

		const res = await carla.agent
			.put(teamPath(projectId, elisa.userId))
			.send({ role: "assistant" });

		expect(res.status).toBe(200);
		expect((await teamOf(carla, projectId)).members).toEqual([
			{
				userId: carla.userId,
				name: "Carla Mendes",
				image: null,
				role: "manager",
			},
			{
				userId: elisa.userId,
				name: "Elisa Ramos",
				image: null,
				role: "assistant",
			},
		]);
	});

	test("a manager cannot give the manager role", async () => {
		const { rafael, carla, elisa } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [
			[carla, "manager"],
			[elisa, "assistant"],
		]);

		const res = await carla.agent
			.put(teamPath(projectId, elisa.userId))
			.send({ role: "manager" });

		expectForbidden(res);
		expect(await membershipsOf(world.db, projectId)).toContainEqual({
			userId: elisa.userId,
			role: "assistant",
		});
	});

	test("a manager cannot demote another manager", async () => {
		const { rafael, carla, diego } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [
			[carla, "manager"],
			[diego, "manager"],
		]);

		const res = await carla.agent
			.put(teamPath(projectId, diego.userId))
			.send({ role: "assistant" });

		expectForbidden(res);
		expect(await membershipsOf(world.db, projectId)).toContainEqual({
			userId: diego.userId,
			role: "manager",
		});
	});

	test("an assistant cannot put anyone on the team", async () => {
		const { rafael, diego, elisa } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [[elisa, "assistant"]]);

		const res = await elisa.agent
			.put(teamPath(projectId, diego.userId))
			.send({ role: "assistant" });

		expectForbidden(res);
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: elisa.userId, role: "assistant" },
		]);
	});
});

describe("DELETE /api/projects/:id/team/:userId", () => {
	test("the admin takes off the last manager, and the project keeps its admins", async () => {
		const { rafael, carla, elisa } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [
			[carla, "manager"],
			[elisa, "assistant"],
		]);

		const res = await rafael.agent.delete(teamPath(projectId, carla.userId));

		expect(res.status).toBe(204);
		expect(await teamOf(rafael, projectId)).toEqual({
			members: [
				{
					userId: elisa.userId,
					name: "Elisa Ramos",
					image: null,
					role: "assistant",
				},
			],
			admins: [{ userId: rafael.userId, name: "Rafael Souza", image: null }],
		});
	});

	test("a manager takes off an assistant", async () => {
		const { rafael, carla, elisa } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [
			[carla, "manager"],
			[elisa, "assistant"],
		]);

		const res = await carla.agent.delete(teamPath(projectId, elisa.userId));

		expect(res.status).toBe(204);
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: carla.userId, role: "manager" },
		]);
	});

	test.each([
		["another manager", "diego"],
		["themself", "carla"],
	] as const)("a manager cannot take off %s", async (_, target) => {
		const { rafael, carla, diego } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [
			[carla, "manager"],
			[diego, "manager"],
		]);

		const res = await carla.agent.delete(
			teamPath(projectId, world.people[target].userId),
		);

		expectForbidden(res);
		expect(await membershipsOf(world.db, projectId)).toHaveLength(2);
	});

	test.each([
		["a manager", "carla"],
		["themself", "elisa"],
	] as const)("an assistant cannot take off %s", async (_, target) => {
		const { rafael, carla, elisa } = world.people;
		const projectId = await createProject(rafael);
		await link(world.db, projectId, [
			[carla, "manager"],
			[elisa, "assistant"],
		]);

		const res = await elisa.agent.delete(
			teamPath(projectId, world.people[target].userId),
		);

		expectForbidden(res);
		expect(await membershipsOf(world.db, projectId)).toHaveLength(2);
	});
});
