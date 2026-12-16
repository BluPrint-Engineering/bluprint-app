import { randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq, inArray } from "drizzle-orm";
import { bootApp } from "../../test/boot-app";
import { AppModule } from "../app.module";
import { DATABASE, Database } from "./database.module";
import {
	license,
	member,
	organization,
	project,
	projectMember,
	user,
} from "./schema";

const UUID_V7 =
	/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

let app: INestApplication;
let db: Database;

const userId = `test-user-${randomUUID()}`;
let organizationId: string;
let projectId: string;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);

	db = app.get<Database>(DATABASE);
	await db.insert(user).values({
		id: userId,
		name: "Engenheira de Obra",
		email: `${randomUUID()}@example.com`,
	});
});

afterAll(async () => {
	await db.delete(user).where(eq(user.id, userId));
	await db.delete(organization).where(eq(organization.id, organizationId));
	await app.close();
});

describe("organization", () => {
	test("writes and reads back the same row", async () => {
		const [created] = await db
			.insert(organization)
			.values({ name: "Casa Moinhos" })
			.returning({ id: organization.id });
		organizationId = created!.id;

		const found = await db.query.organization.findFirst({
			where: eq(organization.id, organizationId),
		});

		expect(found?.name).toBe("Casa Moinhos");
		expect(found?.createdAt).toBeInstanceOf(Date);
	});

	test("takes its id from the database, as a time-ordered uuid v7", async () => {
		const [first] = await db
			.insert(organization)
			.values({ name: "Primeira" })
			.returning({ id: organization.id });
		const [second] = await db
			.insert(organization)
			.values({ name: "Segunda" })
			.returning({ id: organization.id });

		expect(first!.id).toMatch(UUID_V7);
		expect(second!.id > first!.id).toBe(true);

		await db.delete(organization).where(eq(organization.id, first!.id));
		await db.delete(organization).where(eq(organization.id, second!.id));
	});
});

describe("member", () => {
	test("writes and reads back the default role and Better Auth's user id", async () => {
		await db.insert(member).values({ organizationId, userId, role: "admin" });

		const found = await db.query.member.findFirst({
			where: eq(member.userId, userId),
		});

		expect(found?.role).toBe("admin");
		expect(found?.userId).toBe(userId);
		expect(found?.organizationId).toBe(organizationId);
	});

	test("rejects a second organization membership for the same person (RF-139)", async () => {
		const personId = `test-user-${randomUUID()}`;
		await db.insert(user).values({
			id: personId,
			name: "Engenheira Disputada",
			email: `${randomUUID()}@example.com`,
		});
		const [first, second] = await db
			.insert(organization)
			.values([{ name: "Primeira Construtora" }, { name: "Outra Construtora" }])
			.returning({ id: organization.id });

		try {
			await db
				.insert(member)
				.values({ organizationId: first!.id, userId: personId, role: "admin" });

			await expect(
				db.insert(member).values({
					organizationId: second!.id,
					userId: personId,
					role: "manager",
				}),
			).rejects.toMatchObject({
				cause: { code: "23505", constraint: "member_user_id_uidx" },
			});
		} finally {
			await db.delete(user).where(eq(user.id, personId));
			await db
				.delete(organization)
				.where(inArray(organization.id, [first!.id, second!.id]));
		}
	});
});

describe("license", () => {
	test("writes and reads back a license of units belonging to the organization", async () => {
		const [created] = await db
			.insert(license)
			.values({ organizationId, units: 500 })
			.returning({ id: license.id });

		const found = await db.query.license.findFirst({
			where: eq(license.id, created!.id),
		});

		expect(found?.organizationId).toBe(organizationId);
		expect(found?.units).toBe(500);
		expect(found?.id).toMatch(UUID_V7);

		await db.delete(license).where(eq(license.id, created!.id));
	});

	test("two licenses coexist in the same organization", async () => {
		const created = await db
			.insert(license)
			.values([
				{ organizationId, units: 100 },
				{ organizationId, units: 50 },
			])
			.returning({ id: license.id });

		expect(created).toHaveLength(2);

		await db.delete(license).where(eq(license.id, created[0]!.id));
		await db.delete(license).where(eq(license.id, created[1]!.id));
	});

	test.each([0, -1])("rejects a license of %i units", async (units) => {
		await expect(
			db.insert(license).values({ organizationId, units }),
		).rejects.toMatchObject({
			cause: { code: "23514", constraint: "license_units_positive" },
		});
	});
});

describe("project", () => {
	test("writes and reads back the same row", async () => {
		const [created] = await db
			.insert(project)
			.values({ organizationId, name: "Casa Moinhos" })
			.returning({ id: project.id });
		projectId = created!.id;

		const found = await db.query.project.findFirst({
			where: eq(project.id, projectId),
		});

		expect(found?.name).toBe("Casa Moinhos");
		expect(found?.organizationId).toBe(organizationId);
		expect(found?.id).toMatch(UUID_V7);
	});

	test("holds a reservation of units, none by default", async () => {
		const found = await db.query.project.findFirst({
			where: eq(project.id, projectId),
		});

		expect(found?.reservedUnits).toBe(0);
	});

	test("rejects a negative reservation", async () => {
		await expect(
			db
				.insert(project)
				.values({ organizationId, name: "Sem Saldo", reservedUnits: -1 }),
		).rejects.toMatchObject({
			cause: {
				code: "23514",
				constraint: "project_reserved_units_non_negative",
			},
		});
	});
});

describe("project_member", () => {
	test("writes and reads back the effective role and Better Auth's user id", async () => {
		await db
			.insert(projectMember)
			.values({ projectId, userId, role: "manager" });

		const found = await db.query.projectMember.findFirst({
			where: eq(projectMember.userId, userId),
		});

		expect(found?.role).toBe("manager");
		expect(found?.userId).toBe(userId);
		expect(found?.projectId).toBe(projectId);
	});

	test("keeps the membership, with added_by null, when the person who added it is deleted", async () => {
		const adderId = `test-user-${randomUUID()}`;
		const addedId = `test-user-${randomUUID()}`;
		await db.insert(user).values([
			{
				id: adderId,
				name: "Rafael Souza",
				email: `${randomUUID()}@example.com`,
			},
			{
				id: addedId,
				name: "Assistente Adicionada",
				email: `${randomUUID()}@example.com`,
			},
		]);

		try {
			const [membership] = await db
				.insert(projectMember)
				.values({
					projectId,
					userId: addedId,
					role: "assistant",
					addedBy: adderId,
				})
				.returning({ id: projectMember.id, addedBy: projectMember.addedBy });
			expect(membership?.addedBy).toBe(adderId);

			await db.delete(user).where(eq(user.id, adderId));

			const found = await db.query.projectMember.findFirst({
				where: eq(projectMember.id, membership!.id),
			});
			expect(found).toMatchObject({ userId: addedId, addedBy: null });
		} finally {
			await db.delete(user).where(inArray(user.id, [adderId, addedId]));
		}
	});
});
