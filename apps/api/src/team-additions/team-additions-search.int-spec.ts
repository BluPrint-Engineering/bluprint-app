import {
	putProfilePhoto,
	removeProfilePhoto,
} from "../../test/profile-photo-support";
import { randomUUID } from "node:crypto";
import {
	teamAdditionPeopleSchema,
	teamAdditionProjectsSchema,
} from "@bluprint/shared";
import { eq, inArray } from "drizzle-orm";
import { organizationOf, type Person } from "../../test/auth-support";
import { link, useTeamWorld } from "../../test/project-team-support";
import {
	addToTeams,
	expectProblem,
	insertProject,
	leaveOrganization,
	TEAM_ADDITIONS,
} from "../../test/team-additions-support";
import { member, user } from "../db/schema";

const world = useTeamWorld({
	rafael: { name: "Rafael Souza", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	fabio: { name: "Fábio Lima", seat: "assistant" },
	fabioOutside: { name: "Fábio Duarte", seat: "outsider" },
	drifter: { name: "Davi Nogueira", seat: "outsider" },
});

const projects = { aurora: "", arvore: "", bloco: "", delivered: "" };

beforeAll(async () => {
	const { rafael, carla, fabio, drifter } = world.people;
	projects.aurora = await insertProject(world.db, rafael, "Residencial Aurora");
	projects.arvore = await insertProject(world.db, rafael, "Árvore Alta");
	projects.bloco = await insertProject(world.db, rafael, "Bloco C");
	projects.delivered = await insertProject(
		world.db,
		rafael,
		"Casa Entregue",
		"delivered",
	);
	await link(world.db, projects.aurora, [[carla, "manager"]]);
	await link(world.db, projects.arvore, [[carla, "assistant"]]);
	await link(world.db, projects.delivered, [
		[carla, "manager"],
		[fabio, "manager"],
	]);
	await leaveOrganization(world.db, drifter);
});

async function emailOf(person: Person): Promise<string> {
	const found = await world.db.query.user.findFirst({
		columns: { email: true },
		where: eq(user.id, person.userId),
	});
	return found!.email;
}

function searchAs(person: Person, q: string) {
	return person.agent.get(`${TEAM_ADDITIONS}/people`).query({ q });
}

async function search(person: Person, q: string) {
	const res = await searchAs(person, q);
	expect(res.status).toBe(200);
	return teamAdditionPeopleSchema.parse(res.body).people;
}

test("#589: people search returns the saved photo and null without one", async () => {
	const { rafael, fabio } = world.people;
	const image = await putProfilePhoto(fabio, "Fábio Lima");
	try {
		expect((await search(rafael, "Fábio"))[0]?.image).toBe(image);
		expect((await search(rafael, "Carla"))[0]?.image).toBeNull();
	} finally {
		await removeProfilePhoto(fabio, "Fábio Lima");
	}
});

describe("GET /api/organization/team-additions/people", () => {
	test("finds a name with accents and case ignored, only in the caller's organization", async () => {
		const { rafael, fabio } = world.people;

		expect(await search(rafael, "FABIO")).toEqual([
			{
				userId: fabio.userId,
				name: "Fábio Lima",
				image: null,
				role: "assistant",
			},
		]);
	});

	test("never finds a person of another organization, by name or by e-mail", async () => {
		const { rafael, fabioOutside } = world.people;

		expect(await search(rafael, "Duarte")).toEqual([]);
		expect(await search(rafael, await emailOf(fabioOutside))).toEqual([]);
	});

	test("finds the person whose e-mail is exactly the text, and nobody by part of an e-mail", async () => {
		const { rafael, carla } = world.people;
		const email = await emailOf(carla);

		expect(await search(rafael, email.toUpperCase())).toEqual([
			{
				userId: carla.userId,
				name: "Carla Mendes",
				image: null,
				role: "manager",
			},
		]);
		expect(await search(rafael, email.slice(0, -1))).toEqual([]);
	});

	test("an admin comes back with the admin role", async () => {
		const { rafael, carla } = world.people;

		expect(await search(carla, "rafael")).toEqual([
			{
				userId: rafael.userId,
				name: "Rafael Souza",
				image: null,
				role: "admin",
			},
		]);
	});

	test("the role is the person's default role, not their role on a project", async () => {
		const { rafael, fabio } = world.people;

		expect(await search(rafael, "lima")).toEqual([
			{
				userId: fabio.userId,
				name: "Fábio Lima",
				image: null,
				role: "assistant",
			},
		]);
	});

	test("answers at most 20 people, by name", async () => {
		const { rafael } = world.people;
		const organizationId = await organizationOf(world.db, rafael.userId);
		const crew = Array.from({ length: 21 }, (_, i) => ({
			id: randomUUID(),
			name: `Operário ${String(i + 1).padStart(2, "0")}`,
			email: `${randomUUID()}@example.com`,
		}));
		await world.db.insert(user).values(crew);
		try {
			await world.db.insert(member).values(
				crew.map(({ id }) => ({
					organizationId,
					userId: id,
					role: "assistant" as const,
				})),
			);

			const found = await search(rafael, "operario");

			expect(found.map(({ name }) => name)).toEqual(
				crew.slice(0, 20).map(({ name }) => name),
			);
		} finally {
			await world.db.delete(user).where(
				inArray(
					user.id,
					crew.map(({ id }) => id),
				),
			);
		}
	});

	test("keeps the person whose e-mail is exactly the text among the 20, however many names hold it", async () => {
		const { rafael } = world.people;
		const organizationId = await organizationOf(world.db, rafael.userId);
		const domain = `${randomUUID()}.test`;
		const namesLeftAsEmail = [
			"adriana",
			"ariana",
			"bibiana",
			"cristiana",
			"daiana",
			"diana",
			"eliana",
			"fabiana",
			"ivana",
			"joana",
			"juliana",
			"liliana",
			"luana",
			"luciana",
			"mariana",
			"rosana",
			"silvana",
			"susana",
			"tatiana",
			"viviana",
		].map((first) => ({
			id: randomUUID(),
			name: `${first}@${domain}`,
			email: `${first}.${randomUUID()}@example.com`,
		}));
		const zuleica = {
			id: randomUUID(),
			name: "Zuleica Prado",
			email: `ana@${domain}`,
		};
		const crew = [...namesLeftAsEmail, zuleica];
		await world.db.insert(user).values(crew);
		try {
			await world.db.insert(member).values(
				crew.map(({ id }) => ({
					organizationId,
					userId: id,
					role: "assistant" as const,
				})),
			);

			const found = await search(rafael, `ana@${domain}`);

			expect(found.map(({ name }) => name)).toEqual([
				...namesLeftAsEmail.slice(0, 19).map(({ name }) => name),
				"Zuleica Prado",
			]);
		} finally {
			await world.db.delete(user).where(
				inArray(
					user.id,
					crew.map(({ id }) => id),
				),
			);
		}
	});

	test.each(["a", " b ", ""])("answers 400 for q %j", async (q) => {
		expectProblem(
			await searchAs(world.people.rafael, q),
			400,
			"VALIDATION_FAILED",
		);
	});

	test("answers 400 without q", async () => {
		expectProblem(
			await world.people.rafael.agent.get(`${TEAM_ADDITIONS}/people`),
			400,
			"VALIDATION_FAILED",
		);
	});

	test("someone who manages only a delivered project gets 403", async () => {
		expectProblem(
			await searchAs(world.people.fabio, "carla"),
			403,
			"FORBIDDEN",
		);
	});
});

describe("GET /api/organization/team-additions/projects", () => {
	async function projectsAs(person: Person) {
		const res = await person.agent.get(`${TEAM_ADDITIONS}/projects`);
		expect(res.status).toBe(200);
		return teamAdditionProjectsSchema.parse(res.body).projects;
	}

	test("the admin gets every project in progress, by name, and never a delivered one", async () => {
		expect(await projectsAs(world.people.rafael)).toEqual([
			{ id: projects.arvore, name: "Árvore Alta" },
			{ id: projects.bloco, name: "Bloco C" },
			{ id: projects.aurora, name: "Residencial Aurora" },
		]);
	});

	test("a manager gets only the projects in progress they manage", async () => {
		expect(await projectsAs(world.people.carla)).toEqual([
			{ id: projects.aurora, name: "Residencial Aurora" },
		]);
	});

	test("someone who manages only a delivered project gets 403", async () => {
		expectProblem(
			await world.people.fabio.agent.get(`${TEAM_ADDITIONS}/projects`),
			403,
			"FORBIDDEN",
		);
	});
});

describe("a caller with no organization", () => {
	test("gets 404 ORGANIZATION_NOT_FOUND on every team-additions route", async () => {
		const { drifter, carla } = world.people;

		expectProblem(
			await searchAs(drifter, "carla"),
			404,
			"ORGANIZATION_NOT_FOUND",
		);
		expectProblem(
			await drifter.agent.get(`${TEAM_ADDITIONS}/projects`),
			404,
			"ORGANIZATION_NOT_FOUND",
		);
		expectProblem(
			await addToTeams(drifter, {
				people: [{ userId: carla.userId, role: "assistant" }],
				projectIds: [projects.aurora],
			}),
			404,
			"ORGANIZATION_NOT_FOUND",
		);
	});
});
