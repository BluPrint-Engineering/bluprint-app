import {
	putProfilePhoto,
	removeProfilePhoto,
} from "../../test/profile-photo-support";
import { personListSchema, personSchema } from "@bluprint/shared";
import {
	joinOrganization,
	organizationOf,
	Person,
} from "../../test/auth-support";
import {
	db,
	defaultRoleOf,
	emailOf,
	expectProblem,
	insertProject,
	link,
	PEOPLE,
	projectRolesOf,
	signUps,
	usePeopleApp,
} from "../../test/people-support";

let admin: Person;
let manager: Person;
let assistant: Person;
let outsider: Person;

let torre: string;
let casa: string;

usePeopleApp();

beforeAll(async () => {
	assistant = await signUps.add("Carla Assistente");
	outsider = await signUps.add("Olga de Fora");
	manager = await signUps.add("Bruno Gerente");
	admin = await signUps.add("Ana Admin");

	const organizationId = await organizationOf(db, admin.userId);
	await joinOrganization(db, assistant, organizationId, "assistant");
	await joinOrganization(db, manager, organizationId, "manager");

	torre = await insertProject(organizationId, "Torre Ipê");
	casa = await insertProject(organizationId, "Casa Moinhos", "delivered");
	await insertProject(organizationId, "Galpão Sul");
	const elsewhere = await insertProject(
		await organizationOf(db, outsider.userId),
		"Obra de Fora",
	);

	await link(torre, manager.userId, "manager");
	await link(casa, manager.userId, "assistant");
	await link(torre, assistant.userId, "assistant");
	await link(elsewhere, outsider.userId, "manager");
});

test("#589: people responses include the saved photo or null", async () => {
	const image = await putProfilePhoto(manager, "Bruno Gerente");
	try {
		const list = personListSchema.parse((await admin.agent.get(PEOPLE)).body);
		expect(
			list.people.find((person) => person.userId === manager.userId)?.image,
		).toBe(image);
		expect(
			list.people.find((person) => person.userId === assistant.userId)?.image,
		).toBeNull();
		const detail = personSchema.parse(
			(await admin.agent.get(`${PEOPLE}/${manager.userId}`)).body,
		);
		expect(detail.image).toBe(image);
	} finally {
		await removeProfilePhoto(manager, "Bruno Gerente");
	}
});

describe("GET /api/organization/people", () => {
	test("lists everyone in the organization by name, with the default role and the projects by name, delivered ones included", async () => {
		const res = await admin.agent.get(PEOPLE);

		expect(res.status).toBe(200);
		expect(personListSchema.parse(res.body)).toEqual({
			people: [
				{
					userId: admin.userId,
					name: "Ana Admin",
					image: null,
					email: await emailOf(admin.userId),
					role: "admin",
					projects: [],
				},
				{
					userId: manager.userId,
					name: "Bruno Gerente",
					image: null,
					email: await emailOf(manager.userId),
					role: "manager",
					projects: [
						{ projectId: casa, name: "Casa Moinhos" },
						{ projectId: torre, name: "Torre Ipê" },
					],
				},
				{
					userId: assistant.userId,
					name: "Carla Assistente",
					image: null,
					email: await emailOf(assistant.userId),
					role: "assistant",
					projects: [{ projectId: torre, name: "Torre Ipê" }],
				},
			],
		});
	});

	test("is refused to a manager and to an assistant", async () => {
		expectProblem(await manager.agent.get(PEOPLE), 403, "FORBIDDEN");
		expectProblem(await assistant.agent.get(PEOPLE), 403, "FORBIDDEN");
	});
});

describe("GET /api/organization/people/:userId", () => {
	test("answers the person with each project's status and the person's role on it, by name", async () => {
		const res = await admin.agent.get(`${PEOPLE}/${manager.userId}`);

		expect(res.status).toBe(200);
		expect(personSchema.parse(res.body)).toEqual({
			userId: manager.userId,
			name: "Bruno Gerente",
			image: null,
			email: await emailOf(manager.userId),
			role: "manager",
			projects: [
				{
					projectId: casa,
					name: "Casa Moinhos",
					status: "delivered",
					role: "assistant",
				},
				{
					projectId: torre,
					name: "Torre Ipê",
					status: "active",
					role: "manager",
				},
			],
		});
	});

	test("answers an admin with no projects", async () => {
		const res = await admin.agent.get(`${PEOPLE}/${admin.userId}`);

		expect(res.status).toBe(200);
		expect(personSchema.parse(res.body)).toMatchObject({
			role: "admin",
			projects: [],
		});
	});

	test("answers 404 PERSON_NOT_FOUND for a person of another organization and for an unknown id", async () => {
		expectProblem(
			await admin.agent.get(`${PEOPLE}/${outsider.userId}`),
			404,
			"PERSON_NOT_FOUND",
		);
		expectProblem(
			await admin.agent.get(`${PEOPLE}/no-such-person`),
			404,
			"PERSON_NOT_FOUND",
		);
	});

	test("answers 404 PERSON_NOT_FOUND to another organization's admin", async () => {
		expectProblem(
			await outsider.agent.get(`${PEOPLE}/${manager.userId}`),
			404,
			"PERSON_NOT_FOUND",
		);
	});

	test("is refused to a manager and to an assistant", async () => {
		expectProblem(
			await manager.agent.get(`${PEOPLE}/${assistant.userId}`),
			403,
			"FORBIDDEN",
		);
		expectProblem(
			await assistant.agent.get(`${PEOPLE}/${manager.userId}`),
			403,
			"FORBIDDEN",
		);
	});
});

describe("PATCH and DELETE /api/organization/people/:userId", () => {
	test("are refused to a manager and to an assistant, and change nothing", async () => {
		expectProblem(
			await manager.agent
				.patch(`${PEOPLE}/${assistant.userId}`)
				.send({ role: "admin" }),
			403,
			"FORBIDDEN",
		);
		expectProblem(
			await assistant.agent.delete(`${PEOPLE}/${manager.userId}`),
			403,
			"FORBIDDEN",
		);
		expectProblem(
			await assistant.agent
				.patch(`${PEOPLE}/${assistant.userId}`)
				.send({ role: "manager" }),
			403,
			"FORBIDDEN",
		);
		expectProblem(
			await manager.agent.delete(`${PEOPLE}/${assistant.userId}`),
			403,
			"FORBIDDEN",
		);

		expect(await defaultRoleOf(manager.userId)).toBe("manager");
		expect(await defaultRoleOf(assistant.userId)).toBe("assistant");
		expect(await projectRolesOf(manager.userId)).toHaveLength(2);
	});

	test("answer 404 PERSON_NOT_FOUND for a person of another organization, who keeps their membership", async () => {
		expectProblem(
			await admin.agent
				.patch(`${PEOPLE}/${outsider.userId}`)
				.send({ role: "manager" }),
			404,
			"PERSON_NOT_FOUND",
		);
		expectProblem(
			await admin.agent.delete(`${PEOPLE}/${outsider.userId}`),
			404,
			"PERSON_NOT_FOUND",
		);

		expect(await defaultRoleOf(outsider.userId)).toBe("admin");
		expect(await projectRolesOf(outsider.userId)).toHaveLength(1);
	});

	test("refuses a role outside the list with 400 VALIDATION_FAILED", async () => {
		expectProblem(
			await admin.agent
				.patch(`${PEOPLE}/${manager.userId}`)
				.send({ role: "owner" }),
			400,
			"VALIDATION_FAILED",
		);
	});
});
