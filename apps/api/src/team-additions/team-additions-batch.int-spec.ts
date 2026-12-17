import { randomUUID } from "node:crypto";
import {
	MAX_TEAM_ADDITION_PEOPLE,
	teamAdditionResultsSchema,
} from "@bluprint/shared";
import { inArray, sql } from "drizzle-orm";
import { organizationOf } from "../../test/auth-support";
import { link, useTeamWorld } from "../../test/project-team-support";
import {
	addToTeams,
	expectProblem,
	insertProject,
	membershipsOf,
} from "../../test/team-additions-support";
import {
	member,
	project as projectTable,
	projectMember,
	user,
} from "../db/schema";

const world = useTeamWorld({
	rafael: { name: "Rafael Souza", seat: "founder" },
	bruna: { name: "Bruna Alves", seat: "admin" },
	carla: { name: "Carla Mendes", seat: "manager" },
	elisa: { name: "Elisa Ramos", seat: "assistant" },
	otavio: { name: "Otávio Prado", seat: "outsider" },
});

function project(name = "Residencial Aurora") {
	return insertProject(world.db, world.people.rafael, name);
}

describe("POST /api/organization/team-additions", () => {
	test("the admin puts two people on two projects, recorded as added by the admin", async () => {
		const { rafael, carla, elisa } = world.people;
		const first = await project();
		const second = await project("Edifício Brisa");

		const res = await addToTeams(rafael, {
			people: [
				{ userId: elisa.userId, role: "assistant" },
				{ userId: carla.userId, role: "manager" },
			],
			projectIds: [first, second],
		});

		expect(res.status).toBe(200);
		expect(teamAdditionResultsSchema.parse(res.body).results).toEqual([
			{ userId: elisa.userId, projectId: first, outcome: "added" },
			{ userId: elisa.userId, projectId: second, outcome: "added" },
			{ userId: carla.userId, projectId: first, outcome: "added" },
			{ userId: carla.userId, projectId: second, outcome: "added" },
		]);
		for (const projectId of [first, second]) {
			expect(await membershipsOf(world.db, projectId)).toEqual(
				expect.arrayContaining([
					{ userId: elisa.userId, role: "assistant", addedBy: rafael.userId },
					{ userId: carla.userId, role: "manager", addedBy: rafael.userId },
				]),
			);
			expect(await membershipsOf(world.db, projectId)).toHaveLength(2);
		}
	});

	test("sending the batch again answers already_member and changes no role", async () => {
		const { rafael, carla, elisa } = world.people;
		const projectId = await project();
		await link(world.db, projectId, [[carla, "assistant"]]);
		const batch = {
			people: [
				{ userId: elisa.userId, role: "assistant" as const },
				{ userId: carla.userId, role: "manager" as const },
			],
			projectIds: [projectId],
		};
		expect((await addToTeams(rafael, batch)).status).toBe(200);

		const again = await addToTeams(rafael, {
			...batch,
			people: [{ userId: elisa.userId, role: "manager" }, batch.people[1]!],
		});

		expect(again.status).toBe(200);
		expect(teamAdditionResultsSchema.parse(again.body).results).toEqual([
			{ userId: elisa.userId, projectId, outcome: "already_member" },
			{ userId: carla.userId, projectId, outcome: "already_member" },
		]);
		expect(await membershipsOf(world.db, projectId)).toEqual(
			expect.arrayContaining([
				{ userId: elisa.userId, role: "assistant", addedBy: rafael.userId },
				{ userId: carla.userId, role: "assistant", addedBy: null },
			]),
		);
	});

	test("a manager adds an assistant to a project they manage", async () => {
		const { carla, elisa } = world.people;
		const projectId = await project();
		await link(world.db, projectId, [[carla, "manager"]]);

		const res = await addToTeams(carla, {
			people: [{ userId: elisa.userId, role: "assistant" }],
			projectIds: [projectId],
		});

		expect(res.status).toBe(200);
		expect(await membershipsOf(world.db, projectId)).toContainEqual({
			userId: elisa.userId,
			role: "assistant",
			addedBy: carla.userId,
		});
	});

	test("an assistant by default who manages a project adds people to it", async () => {
		const { carla, elisa } = world.people;
		const projectId = await project();
		await link(world.db, projectId, [[elisa, "manager"]]);

		const res = await addToTeams(elisa, {
			people: [{ userId: carla.userId, role: "assistant" }],
			projectIds: [projectId],
		});

		expect(res.status).toBe(200);
		expect(await membershipsOf(world.db, projectId)).toContainEqual({
			userId: carla.userId,
			role: "assistant",
			addedBy: elisa.userId,
		});
	});

	test("a manager cannot give the manager role", async () => {
		const { carla, elisa } = world.people;
		const projectId = await project();
		await link(world.db, projectId, [[carla, "manager"]]);

		expectProblem(
			await addToTeams(carla, {
				people: [{ userId: elisa.userId, role: "manager" }],
				projectIds: [projectId],
			}),
			403,
			"FORBIDDEN",
		);
		expect(await membershipsOf(world.db, projectId)).toHaveLength(1);
	});

	test("a manager cannot add to a project where they are only an assistant", async () => {
		const { carla, elisa } = world.people;
		const managed = await project();
		const foreign = await project("Edifício Brisa");
		await link(world.db, managed, [[carla, "manager"]]);
		await link(world.db, foreign, [[carla, "assistant"]]);

		expectProblem(
			await addToTeams(carla, {
				people: [{ userId: elisa.userId, role: "assistant" }],
				projectIds: [managed, foreign],
			}),
			403,
			"FORBIDDEN",
		);
		expect(await membershipsOf(world.db, managed)).toHaveLength(1);
	});

	test("a manager gets 404 for a project of the organization they cannot see", async () => {
		const { carla, elisa } = world.people;
		const managed = await project();
		const unseen = await project("Edifício Brisa");
		await link(world.db, managed, [[carla, "manager"]]);

		expectProblem(
			await addToTeams(carla, {
				people: [{ userId: elisa.userId, role: "assistant" }],
				projectIds: [managed, unseen],
			}),
			404,
			"PROJECT_NOT_FOUND",
		);
		expect(await membershipsOf(world.db, managed)).toHaveLength(1);
	});

	test("an assistant who manages no project cannot add anyone", async () => {
		const { carla, elisa } = world.people;
		const projectId = await project();
		await link(world.db, projectId, [[elisa, "assistant"]]);

		expectProblem(
			await addToTeams(elisa, {
				people: [{ userId: carla.userId, role: "assistant" }],
				projectIds: [projectId],
			}),
			403,
			"FORBIDDEN",
		);
		expect(await membershipsOf(world.db, projectId)).toHaveLength(1);
	});

	test("a delivered project refuses the whole batch", async () => {
		const { rafael, elisa } = world.people;
		const active = await project();
		const delivered = await insertProject(
			world.db,
			rafael,
			"Casa Entregue",
			"delivered",
		);

		expectProblem(
			await addToTeams(rafael, {
				people: [{ userId: elisa.userId, role: "assistant" }],
				projectIds: [active, delivered],
			}),
			409,
			"PROJECT_DELIVERED",
		);
		expect(await membershipsOf(world.db, active)).toEqual([]);
	});

	test("a person from another organization refuses the whole batch", async () => {
		const { rafael, elisa, otavio } = world.people;
		const projectId = await project();

		expectProblem(
			await addToTeams(rafael, {
				people: [
					{ userId: elisa.userId, role: "assistant" },
					{ userId: otavio.userId, role: "assistant" },
				],
				projectIds: [projectId],
			}),
			404,
			"PERSON_NOT_FOUND",
		);
		expect(await membershipsOf(world.db, projectId)).toEqual([]);
	});

	test("an admin cannot be added", async () => {
		const { rafael, bruna, elisa } = world.people;
		const projectId = await project();

		expectProblem(
			await addToTeams(rafael, {
				people: [
					{ userId: elisa.userId, role: "assistant" },
					{ userId: bruna.userId, role: "manager" },
				],
				projectIds: [projectId],
			}),
			409,
			"PERSON_IS_ADMIN",
		);
		expect(await membershipsOf(world.db, projectId)).toEqual([]);
	});

	test("a project id in capitals is that same project, added and answered in lower case", async () => {
		const { rafael, elisa } = world.people;
		const projectId = await project();

		const res = await addToTeams(rafael, {
			people: [{ userId: elisa.userId, role: "assistant" }],
			projectIds: [projectId.toUpperCase()],
		});

		expect(res.status).toBe(200);
		expect(teamAdditionResultsSchema.parse(res.body).results).toEqual([
			{ userId: elisa.userId, projectId, outcome: "added" },
		]);
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: elisa.userId, role: "assistant", addedBy: rafael.userId },
		]);
	});

	test("adds the most people a batch takes to enough projects to pass the database's limit of parameters in one statement", async () => {
		const { rafael } = world.people;
		const organizationId = await organizationOf(world.db, rafael.userId);
		const postgresMaxParameters = 65_535;
		const parametersPerMembership = 4;
		const projectCount =
			Math.floor(
				postgresMaxParameters /
					(parametersPerMembership * MAX_TEAM_ADDITION_PEOPLE),
			) + 1;
		const crew = Array.from({ length: MAX_TEAM_ADDITION_PEOPLE }, (_, i) => ({
			id: randomUUID(),
			name: `Operário ${i + 1}`,
			email: `${randomUUID()}@example.com`,
		}));
		await world.db.insert(user).values(crew);
		const towers = await world.db
			.insert(projectTable)
			.values(
				Array.from({ length: projectCount }, (_, i) => ({
					organizationId,
					name: `Torre ${i + 1}`,
					status: "active" as const,
				})),
			)
			.returning({ id: projectTable.id });
		const projectIds = towers.map(({ id }) => id);
		try {
			await world.db.insert(member).values(
				crew.map(({ id }) => ({
					organizationId,
					userId: id,
					role: "assistant" as const,
				})),
			);

			const res = await addToTeams(rafael, {
				people: crew.map(({ id }) => ({ userId: id, role: "assistant" })),
				projectIds,
			});

			expect(res.status).toBe(200);
			const { results } = teamAdditionResultsSchema.parse(res.body);
			expect(results).toHaveLength(MAX_TEAM_ADDITION_PEOPLE * projectCount);
			expect(results.filter(({ outcome }) => outcome !== "added")).toEqual([]);
			const [stored] = await world.db
				.select({ count: sql<number>`count(*)::int` })
				.from(projectMember)
				.where(inArray(projectMember.projectId, projectIds));
			expect(stored!.count).toBe(MAX_TEAM_ADDITION_PEOPLE * projectCount);
		} finally {
			await world.db
				.delete(projectTable)
				.where(inArray(projectTable.id, projectIds));
			await world.db.delete(user).where(
				inArray(
					user.id,
					crew.map(({ id }) => id),
				),
			);
		}
	});

	test("a project of another organization answers 404", async () => {
		const { rafael, elisa, otavio } = world.people;
		const foreign = await insertProject(world.db, otavio, "Torre Ipê");

		expectProblem(
			await addToTeams(rafael, {
				people: [{ userId: elisa.userId, role: "assistant" }],
				projectIds: [foreign],
			}),
			404,
			"PROJECT_NOT_FOUND",
		);
		expect(await membershipsOf(world.db, foreign)).toEqual([]);
	});

	test.each([
		[
			"31 people",
			{
				people: Array.from({ length: 31 }, () => ({
					userId: randomUUID(),
					role: "assistant",
				})),
				projectIds: [randomUUID()],
			},
		],
		["no people", { people: [], projectIds: [randomUUID()] }],
		[
			"a repeated person",
			{
				people: [
					{ userId: "same-person", role: "assistant" },
					{ userId: "same-person", role: "manager" },
				],
				projectIds: [randomUUID()],
			},
		],
		[
			"no project",
			{ people: [{ userId: "someone", role: "assistant" }], projectIds: [] },
		],
		[
			"a repeated project",
			{
				people: [{ userId: "someone", role: "assistant" }],
				projectIds: [
					"0190a000-0000-7000-8000-000000000001",
					"0190a000-0000-7000-8000-000000000001",
				],
			},
		],
		[
			"one project in capitals and in lower case",
			{
				people: [{ userId: "someone", role: "assistant" }],
				projectIds: [
					"0190A000-0000-7000-8000-00000000000B",
					"0190a000-0000-7000-8000-00000000000b",
				],
			},
		],
	])("answers 400 for %s", async (_case, body) => {
		expectProblem(
			await world.people.rafael.agent
				.post("/api/organization/team-additions")
				.send(body),
			400,
			"VALIDATION_FAILED",
		);
	});
});
