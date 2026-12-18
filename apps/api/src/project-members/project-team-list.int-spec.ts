import {
	putProfilePhoto,
	removeProfilePhoto,
} from "../../test/profile-photo-support";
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

test("#589: team members and admins include their photo or null", async () => {
	const { bruno, angela, erica, fabio } = world.people;
	const projectId = await createProject(bruno);
	await link(world.db, projectId, [
		[erica, "manager"],
		[fabio, "assistant"],
	]);
	const adminImage = await putProfilePhoto(bruno, "Bruno Almeida");
	const memberImage = await putProfilePhoto(erica, "Érica Lima");
	try {
		const team = await teamOf(bruno, projectId);
		expect(team.admins.find((p) => p.userId === bruno.userId)?.image).toBe(
			adminImage,
		);
		expect(
			team.admins.find((p) => p.userId === angela.userId)?.image,
		).toBeNull();
		expect(team.members.find((p) => p.userId === erica.userId)?.image).toBe(
			memberImage,
		);
		expect(
			team.members.find((p) => p.userId === fabio.userId)?.image,
		).toBeNull();
	} finally {
		await removeProfilePhoto(bruno, "Bruno Almeida");
		await removeProfilePhoto(erica, "Érica Lima");
	}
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
			{
				userId: erica.userId,
				name: "Érica Lima",
				image: null,
				role: "manager",
			},
			{
				userId: fabio.userId,
				name: "Fábio Rocha",
				image: null,
				role: "manager",
			},
			{
				userId: davi.userId,
				name: "davi Costa",
				image: null,
				role: "assistant",
			},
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
			{ userId: angela.userId, name: "Ângela Souza", image: null },
			{ userId: bruno.userId, name: "Bruno Almeida", image: null },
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
