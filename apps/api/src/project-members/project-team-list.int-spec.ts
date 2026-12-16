import {
	createProject,
	link,
	membershipsOf,
	teamOf,
	useTeamWorld,
} from "../../test/project-team-support";

const world = useTeamWorld({
	bruno: { name: "Bruno Almeida", seat: "founder" },
	angela: { name: "Ângela Souza", seat: "admin" },
	erica: { name: "Érica Lima", seat: "manager" },
	fabio: { name: "Fábio Rocha", seat: "manager" },
	davi: { name: "davi Costa", seat: "assistant" },
});

describe("GET /api/projects/:id/team", () => {
	test("lists the managers first, by name in pt-BR order, then the assistants", async () => {
		const { bruno, erica, fabio, davi } = world.people;
		const projectId = await createProject(bruno);
		await link(world.db, projectId, [
			[fabio, "manager"],
			[davi, "assistant"],
			[erica, "manager"],
		]);

		const { members } = await teamOf(bruno, projectId);

		expect(members).toEqual([
			{ userId: erica.userId, name: "Érica Lima", role: "manager" },
			{ userId: fabio.userId, name: "Fábio Rocha", role: "manager" },
			{ userId: davi.userId, name: "davi Costa", role: "assistant" },
		]);
	});

	test("orders the assistants by name in pt-BR order", async () => {
		const { bruno, erica, fabio, davi } = world.people;
		const projectId = await createProject(bruno);
		await link(world.db, projectId, [
			[fabio, "assistant"],
			[erica, "manager"],
			[davi, "assistant"],
		]);

		const { members } = await teamOf(bruno, projectId);

		expect(members.map(({ name }) => name)).toEqual([
			"Érica Lima",
			"davi Costa",
			"Fábio Rocha",
		]);
	});

	test("lists every admin of the organization by name, though no admin holds a membership on the project", async () => {
		const { bruno, angela, erica } = world.people;
		const projectId = await createProject(bruno);
		await link(world.db, projectId, [[erica, "manager"]]);

		const { admins } = await teamOf(bruno, projectId);

		expect(admins).toEqual([
			{ userId: angela.userId, name: "Ângela Souza" },
			{ userId: bruno.userId, name: "Bruno Almeida" },
		]);
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: erica.userId, role: "manager" },
		]);
	});

	test.each([
		["the admin", "bruno"],
		["a manager of the project", "erica"],
		["an assistant of the project", "davi"],
	] as const)("%s lists the team", async (_, caller) => {
		const { bruno, erica, davi } = world.people;
		const projectId = await createProject(bruno);
		await link(world.db, projectId, [
			[erica, "manager"],
			[davi, "assistant"],
		]);

		const team = await teamOf(world.people[caller], projectId);

		expect(team.members.map(({ userId }) => userId)).toEqual([
			erica.userId,
			davi.userId,
		]);
		expect(team.admins).toHaveLength(2);
	});
});
