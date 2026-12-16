import { personSchema } from "@bluprint/shared";
import {
	joinOrganization,
	organizationOf,
	Person,
} from "../../test/auth-support";
import {
	db,
	defaultRoleOf,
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

let torre: string;
let casa: string;

usePeopleApp();

beforeAll(async () => {
	admin = await signUps.add("Ana Admin");
	manager = await signUps.add("Bruno Gerente");
	assistant = await signUps.add("Carla Assistente");

	const organizationId = await organizationOf(db, admin.userId);
	await joinOrganization(db, manager, organizationId, "manager");
	await joinOrganization(db, assistant, organizationId, "assistant");

	torre = await insertProject(organizationId, "Torre Ipê");
	casa = await insertProject(organizationId, "Casa Moinhos", "delivered");

	await link(torre, manager.userId, "manager");
	await link(casa, manager.userId, "assistant");
	await link(torre, assistant.userId, "assistant");
	await link(casa, assistant.userId, "assistant");
});

describe("PATCH /api/organization/people/:userId", () => {
	test("changes only the default role and leaves the role on each project as it was (RF-124)", async () => {
		const before = await projectRolesOf(manager.userId);

		const res = await admin.agent
			.patch(`${PEOPLE}/${manager.userId}`)
			.send({ role: "assistant" });

		expect(res.status).toBe(200);
		expect(personSchema.parse(res.body)).toMatchObject({
			userId: manager.userId,
			role: "assistant",
			projects: [
				{ projectId: casa, status: "delivered", role: "assistant" },
				{ projectId: torre, status: "active", role: "manager" },
			],
		});
		expect(await defaultRoleOf(manager.userId)).toBe("assistant");
		expect(await projectRolesOf(manager.userId)).toEqual(before);
	});

	test("makes a person admin and ends their project memberships, delivered ones included; repeating answers 409 PERSON_IS_ADMIN", async () => {
		const res = await admin.agent
			.patch(`${PEOPLE}/${assistant.userId}`)
			.send({ role: "admin" });

		expect(res.status).toBe(200);
		expect(personSchema.parse(res.body)).toMatchObject({
			userId: assistant.userId,
			role: "admin",
			projects: [],
		});
		expect(await defaultRoleOf(assistant.userId)).toBe("admin");
		expect(await projectRolesOf(assistant.userId)).toEqual([]);
		expect(await projectRolesOf(manager.userId)).toHaveLength(2);

		expectProblem(
			await admin.agent
				.patch(`${PEOPLE}/${assistant.userId}`)
				.send({ role: "admin" }),
			409,
			"PERSON_IS_ADMIN",
		);
	});

	test("answers 409 PERSON_IS_ADMIN for an admin whatever the role sent, and leaves them admin", async () => {
		expectProblem(
			await admin.agent
				.patch(`${PEOPLE}/${admin.userId}`)
				.send({ role: "manager" }),
			409,
			"PERSON_IS_ADMIN",
		);
		expect(await defaultRoleOf(admin.userId)).toBe("admin");
	});
});
