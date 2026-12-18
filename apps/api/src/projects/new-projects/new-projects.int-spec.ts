import {
	putProfilePhoto,
	removeProfilePhoto,
} from "../../../test/profile-photo-support";
import {
	link,
	teamPath,
	useTeamWorld,
} from "../../../test/project-team-support";
import {
	added,
	dismissNotice,
	insertProject,
	leaveOrganization,
	newProjectsOf,
	openProject,
	projectsOf,
} from "../../../test/team-additions-support";
import type { Person } from "../../../test/auth-support";

const world = useTeamWorld({
	rafael: { name: "Rafael Souza", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	elisa: { name: "Elisa Ramos", seat: "assistant" },
	diego: { name: "Diego Prado", seat: "assistant" },
	drifter: { name: "Davi Nogueira", seat: "outsider" },
});

beforeAll(async () => {
	await leaveOrganization(world.db, world.people.drifter);
});

function project(name: string) {
	return insertProject(world.db, world.people.rafael, name);
}

async function isNew(person: Person, projectId: string) {
	const found = (await projectsOf(person)).find(({ id }) => id === projectId);
	return found?.isNew;
}

test("#589: new projects include the adder photo or null", async () => {
	const { rafael, carla, diego } = world.people;
	await dismissNotice(diego);
	const first = await project("Foto Aurora");
	const second = await project("Foto Brisa");
	await link(world.db, second, [[carla, "manager"]]);
	const image = await putProfilePhoto(rafael, "Rafael Souza");
	try {
		await added(rafael, [[diego, "assistant"]], [first]);
		await added(carla, [[diego, "assistant"]], [second]);
		const projects = await newProjectsOf(diego);
		expect(projects.find((p) => p.id === first)?.addedByImage).toBe(image);
		expect(projects.find((p) => p.id === second)?.addedByImage).toBeNull();
	} finally {
		await removeProfilePhoto(rafael, "Rafael Souza");
		await dismissNotice(diego);
	}
});

describe("isNew on a project", () => {
	test("is true after the batch and false once the person opens the project", async () => {
		const { rafael, elisa } = world.people;
		const projectId = await project("Residencial Aurora");
		await added(rafael, [[elisa, "assistant"]], [projectId]);

		expect(await isNew(elisa, projectId)).toBe(true);
		await openProject(elisa, projectId);
		expect(await isNew(elisa, projectId)).toBe(false);
	});

	test("is false after the team route undoes a removal", async () => {
		const { rafael, elisa } = world.people;
		const projectId = await project("Edifício Brisa");
		await added(rafael, [[elisa, "assistant"]], [projectId]);
		expect(await isNew(elisa, projectId)).toBe(true);

		const removed = await rafael.agent.delete(
			teamPath(projectId, elisa.userId),
		);
		const undone = await rafael.agent
			.put(teamPath(projectId, elisa.userId))
			.send({ role: "assistant" });

		expect(removed.status).toBe(204);
		expect(undone.status).toBe(200);
		expect(await isNew(elisa, projectId)).toBe(false);
	});

	test("is true again for someone who left and came back through the batch, until they open it", async () => {
		const { rafael, elisa } = world.people;
		const projectId = await project("Casa Moinhos");
		await link(world.db, projectId, [[elisa, "assistant"]]);
		await openProject(elisa, projectId);
		expect(
			(await rafael.agent.delete(teamPath(projectId, elisa.userId))).status,
		).toBe(204);

		await added(rafael, [[elisa, "assistant"]], [projectId]);

		expect(await isNew(elisa, projectId)).toBe(true);
		await openProject(elisa, projectId);
		expect(await isNew(elisa, projectId)).toBe(false);
	});
});

describe("the default order", () => {
	test("puts new projects first, the most recently added first whenever the project was created, before one used a moment ago", async () => {
		const { rafael, elisa } = world.people;
		const used = await project("Ordem Alfa");
		const addedLast = await project("Ordem Beta");
		const addedFirst = await project("Ordem Gama");
		await link(world.db, used, [[elisa, "assistant"]]);
		await openProject(elisa, used);

		await added(rafael, [[elisa, "assistant"]], [addedFirst]);
		await added(rafael, [[elisa, "assistant"]], [addedLast]);

		expect((await projectsOf(elisa, "q=Ordem")).map(({ id }) => id)).toEqual([
			addedLast,
			addedFirst,
			used,
		]);
		expect(
			(await projectsOf(elisa, "q=Ordem&sort=name")).map(({ id }) => id),
		).toEqual([used, addedLast, addedFirst]);
	});
});

describe("GET /api/me/new-projects", () => {
	test("names who added the person to one new project", async () => {
		const { rafael, diego } = world.people;
		await dismissNotice(diego);
		const projectId = await project("Aviso Um");

		await added(rafael, [[diego, "assistant"]], [projectId]);

		expect(await newProjectsOf(diego)).toEqual([
			{
				id: projectId,
				name: "Aviso Um",
				addedBy: "Rafael Souza",
				addedByImage: null,
			},
		]);
	});

	test("lists three new projects with who added each, the most recently added first whenever the project was created", async () => {
		const { rafael, carla, diego } = world.people;
		await dismissNotice(diego);
		const third = await project("Aviso Quatro");
		const second = await project("Aviso Três");
		const first = await project("Aviso Dois");
		await link(world.db, second, [[carla, "manager"]]);

		await added(rafael, [[diego, "assistant"]], [first]);
		await added(carla, [[diego, "assistant"]], [second]);
		await added(rafael, [[diego, "assistant"]], [third]);

		expect(await newProjectsOf(diego)).toEqual([
			{
				id: third,
				name: "Aviso Quatro",
				addedBy: "Rafael Souza",
				addedByImage: null,
			},
			{
				id: second,
				name: "Aviso Três",
				addedBy: "Carla Mendes",
				addedByImage: null,
			},
			{
				id: first,
				name: "Aviso Dois",
				addedBy: "Rafael Souza",
				addedByImage: null,
			},
		]);
	});

	test("closing the notice empties it, and the projects stay new until opened", async () => {
		const { rafael, diego } = world.people;
		await dismissNotice(diego);
		const projectId = await project("Aviso Cinco");
		await added(rafael, [[diego, "assistant"]], [projectId]);

		await dismissNotice(diego);

		expect(await newProjectsOf(diego)).toEqual([]);
		expect(await isNew(diego, projectId)).toBe(true);
	});

	test("a project added after the notice was closed brings it back with that project alone", async () => {
		const { rafael, diego } = world.people;
		await dismissNotice(diego);
		await added(rafael, [[diego, "assistant"]], [await project("Aviso Seis")]);
		await dismissNotice(diego);
		const later = await project("Aviso Sete");

		await added(rafael, [[diego, "assistant"]], [later]);

		expect(await newProjectsOf(diego)).toEqual([
			{
				id: later,
				name: "Aviso Sete",
				addedBy: "Rafael Souza",
				addedByImage: null,
			},
		]);
	});

	test("drops a project once the person opens it", async () => {
		const { rafael, diego } = world.people;
		await dismissNotice(diego);
		const projectId = await project("Aviso Oito");
		await added(rafael, [[diego, "assistant"]], [projectId]);

		await openProject(diego, projectId);

		expect(await newProjectsOf(diego)).toEqual([]);
	});

	test("answers an empty list to an account with no organization", async () => {
		expect(await newProjectsOf(world.people.drifter)).toEqual([]);
		await dismissNotice(world.people.drifter);
	});
});
