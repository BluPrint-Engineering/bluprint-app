import {
	accountExists,
	addAdminTo,
	deleteAccount,
	expectProblem,
	joinedAs,
} from "../../test/account-deletion-support";
import {
	createAccount,
	organizationOf,
	PASSWORD,
	signUp,
	SignUps,
} from "../../test/auth-support";
import { member } from "../db/schema";
import { useFilesWorld } from "../../test/files-support";

let signUps: SignUps | undefined;

afterAll(async () => {
	await signUps?.removeAll();
});

const world = useFilesWorld();

beforeAll(() => {
	signUps = new SignUps(world.server, world.db);
});

describe("POST /api/me/deletion: the password limit", () => {
	test("5 wrong passwords answer 400 INVALID_PASSWORD, and the 6th answers 429 even with the right one", async () => {
		const person = await signUps!.add("Esqueceu A Senha");

		for (let attempt = 0; attempt < 5; attempt += 1) {
			expectProblem(
				await deleteAccount(person, "senha-errada-123"),
				400,
				"INVALID_PASSWORD",
			);
		}
		expectProblem(
			await deleteAccount(person, PASSWORD),
			429,
			"TOO_MANY_REQUESTS",
		);

		expect(await accountExists(world.db, person.userId)).toBe(true);
	});

	test("parallel wrong passwords get at most 5 answers of 400 and the rest 429", async () => {
		const person = await signUps!.add("Chuta Em Paralelo");

		const answers = await Promise.all(
			Array.from({ length: 8 }, () =>
				deleteAccount(person, "senha-errada-123"),
			),
		);

		const statuses = answers.map((res) => res.status);
		expect(statuses.filter((status) => status === 400)).toHaveLength(5);
		expect(statuses.filter((status) => status === 429)).toHaveLength(3);
	});

	test("a wrong password changes nothing and the right one still works under the limit", async () => {
		const person = await createAccount(world.server, "Digitou Errado");
		await signUps!.record(person.userId);

		expectProblem(
			await deleteAccount(person, "senha-errada-123"),
			400,
			"INVALID_PASSWORD",
		);
		expect(await accountExists(world.db, person.userId)).toBe(true);
		expect((await deleteAccount(person, PASSWORD)).status).toBe(204);
	});
});

describe("POST /api/me/deletion: the only admin", () => {
	test("the only admin of an organization is refused with 409 ONLY_ADMIN and nothing changes", async () => {
		const founder = await signUps!.add("Admin Sozinho");
		const organizationId = await organizationOf(world.db, founder.userId);

		expectProblem(await deleteAccount(founder, PASSWORD), 409, "ONLY_ADMIN");

		expect(await accountExists(world.db, founder.userId)).toBe(true);
		expect(await joinedAs(world.db, founder.userId, organizationId)).toBe(
			"admin",
		);
	});

	test("the only admin among other members is refused too", async () => {
		const founder = await signUps!.add("Admin Com Equipe");
		const organizationId = await organizationOf(world.db, founder.userId);
		const manager = await createAccount(world.server, "Gerente Da Equipe");
		await signUps!.record(manager.userId);
		await world.db
			.insert(member)
			.values({ organizationId, userId: manager.userId, role: "manager" });

		expectProblem(await deleteAccount(founder, PASSWORD), 409, "ONLY_ADMIN");
	});

	test("with two admins one deletes the account and the one left is refused", async () => {
		const first = await signUps!.add("Primeiro Admin");
		const organizationId = await organizationOf(world.db, first.userId);
		const second = await addAdminTo(
			world.server,
			world.db,
			organizationId,
			"Segundo Admin",
		);
		await signUps!.record(second.userId);

		expect((await deleteAccount(second, PASSWORD)).status).toBe(204);
		expectProblem(await deleteAccount(first, PASSWORD), 409, "ONLY_ADMIN");
		expect(await accountExists(world.db, first.userId)).toBe(true);
	});

	test("two admins deleting at the same time: one answers 204 and the other 409", async () => {
		const first = await signUps!.add("Admin Simultâneo A");
		const organizationId = await organizationOf(world.db, first.userId);
		const second = await addAdminTo(
			world.server,
			world.db,
			organizationId,
			"Admin Simultâneo B",
		);
		await signUps!.record(second.userId);

		const answers = await Promise.all([
			deleteAccount(first, PASSWORD),
			deleteAccount(second, PASSWORD),
		]);

		expect(answers.map((res) => res.status).sort()).toEqual([204, 409]);
		const survivors = [first, second].filter(
			(_, index) => answers[index]!.status === 409,
		);
		expect(await accountExists(world.db, survivors[0]!.userId)).toBe(true);
	});

	test("an admin of another organization does not count as an admin here", async () => {
		const other = await signUp(world.server, "Admin De Fora");
		await signUps!.record(other.userId);
		const founder = await signUps!.add("Admin Isolado");

		expectProblem(await deleteAccount(founder, PASSWORD), 409, "ONLY_ADMIN");
	});
});
