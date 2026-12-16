import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { DATABASE_URL_E2E } from "./env";
import { ADMIN_EMAIL, SEED_PASSWORD } from "./seed-account";

export interface Account {
	userId: string;
	name: string;
	email: string;
}

export type Role = "admin" | "manager" | "assistant";

const ORGANIZATION_NAME = "Construtora Teste";
const ADMIN_NAME = "Admin Teste";
const NO_ORGANIZATION_NAME = "Pessoa Sem Construtora";
const LICENSE_UNITS = 500;

const betterAuthId = () => randomBytes(16).toString("hex");

async function inTransaction<T>(
	work: (client: Client) => Promise<T>,
): Promise<T> {
	const client = new Client({ connectionString: DATABASE_URL_E2E });
	await client.connect();
	try {
		await client.query("BEGIN");
		const result = await work(client);
		await client.query("COMMIT");
		return result;
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		await client.end();
	}
}

async function insertAccount(client: Client, name: string): Promise<Account> {
	const account = {
		userId: betterAuthId(),
		name,
		email: `${randomUUID()}@e2e.test`,
	};
	await client.query(
		`INSERT INTO "user" (id, name, email) VALUES ($1, $2, $3)`,
		[account.userId, account.name, account.email],
	);
	const credential = await client.query(
		`INSERT INTO account (id, issuer, account_id, provider_id, user_id, password, updated_at)
		 SELECT $1, seeded.issuer, $2, seeded.provider_id, $2, seeded.password, now()
		   FROM account seeded
		   JOIN "user" owner ON owner.id = seeded.user_id
		  WHERE owner.email = $3 AND seeded.password IS NOT NULL`,
		[betterAuthId(), account.userId, ADMIN_EMAIL],
	);
	if (credential.rowCount !== 1) {
		throw new Error(`${ADMIN_EMAIL} has no password account: run the seed`);
	}
	return account;
}

async function insertMember(
	client: Client,
	organizationId: string,
	userId: string,
	role: Role,
): Promise<void> {
	await client.query(
		"INSERT INTO member (organization_id, user_id, role) VALUES ($1, $2, $3)",
		[organizationId, userId, role],
	);
}

export async function createOrganization({
	adminName = ADMIN_NAME,
}: {
	adminName?: string;
} = {}): Promise<{
	organizationId: string;
	admin: Account;
}> {
	return inTransaction(async (client) => {
		const admin = await insertAccount(client, adminName);
		const {
			rows: [created],
		} = await client.query<{ id: string }>(
			"INSERT INTO organization (name) VALUES ($1) RETURNING id",
			[ORGANIZATION_NAME],
		);
		if (!created) {
			throw new Error("The organization insert returned no id");
		}
		const organizationId = created.id;
		await insertMember(client, organizationId, admin.userId, "admin");
		await client.query(
			"INSERT INTO license (organization_id, units) VALUES ($1, $2)",
			[organizationId, LICENSE_UNITS],
		);
		return { organizationId, admin };
	});
}

export async function addPerson(
	organizationId: string,
	person: { name: string; role: Role },
): Promise<Account> {
	return inTransaction(async (client) => {
		const account = await insertAccount(client, person.name);
		await insertMember(client, organizationId, account.userId, person.role);
		return account;
	});
}

export async function createAccount(): Promise<Account> {
	return inTransaction((client) => insertAccount(client, NO_ORGANIZATION_NAME));
}

export async function signInAs(page: Page, account: Account): Promise<void> {
	await page.goto("/login");
	await page.getByLabel("E-mail").fill(account.email);
	await page.getByLabel("Senha", { exact: true }).fill(SEED_PASSWORD);
	await page.getByRole("button", { name: "Entrar" }).click();
	await expect(page).toHaveURL("/projects");
}
