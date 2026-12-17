import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import {
	ConnectionFault,
	closedPort,
	startTcpStandIn,
	TcpStandIn,
	urlThroughPort,
} from "../../test/tcp-fault-support";
import { applyMigrations, migrationsFolder } from "./migrator";

const scratchDatabase = `bluprint_migrator_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
const retryScratchDatabases: string[] = [];

function urlFor(database: string): string {
	const url = new URL(process.env.DATABASE_URL!);
	url.pathname = `/${database}`;
	return url.toString();
}

async function withClient<T>(
	database: string,
	run: (client: Client) => Promise<T>,
): Promise<T> {
	const client = new Client({ connectionString: urlFor(database) });
	await client.connect();
	try {
		return await run(client);
	} finally {
		await client.end();
	}
}

async function createRetryScratchDatabase(): Promise<string> {
	const name = `bluprint_migrator_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
	await withClient("postgres", (client) =>
		client.query(`CREATE DATABASE "${name}"`),
	);
	retryScratchDatabases.push(name);
	return name;
}

async function appliedMigrations(database: string): Promise<number> {
	return withClient(database, async (client) => {
		const applied = await client.query<{ n: number }>(
			"SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations",
		);
		return applied.rows[0]?.n ?? 0;
	});
}

const journalEntries = (
	JSON.parse(
		readFileSync(join(migrationsFolder, "meta/_journal.json"), "utf8"),
	) as { entries: unknown[] }
).entries.length;

beforeAll(async () => {
	await withClient("postgres", (client) =>
		client.query(`CREATE DATABASE "${scratchDatabase}"`),
	);
});

afterAll(async () => {
	await withClient("postgres", async (client) => {
		for (const name of [scratchDatabase, ...retryScratchDatabases]) {
			await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
		}
	});
});

describe("applyMigrations", () => {
	test("applies every migration to an empty database", async () => {
		await applyMigrations(urlFor(scratchDatabase));

		await withClient(scratchDatabase, async (client) => {
			const applied = await client.query<{ n: number }>(
				"SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations",
			);
			expect(applied.rows[0]?.n).toBe(journalEntries);

			const tables = await client.query(
				"SELECT to_regclass('public.project') AS project, to_regclass('public.project_member') AS project_member",
			);
			expect(tables.rows[0]).toEqual({
				project: "project",
				project_member: "project_member",
			});
		});
	});

	test("is a no-op when everything is already applied", async () => {
		await applyMigrations(urlFor(scratchDatabase));

		await withClient(scratchDatabase, async (client) => {
			const applied = await client.query<{ n: number }>(
				"SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations",
			);
			expect(applied.rows[0]?.n).toBe(journalEntries);
		});
	});
});

describe("applyMigrations retrying the first connection (issue #176)", () => {
	const attempts = 5;
	const retryDelaysMs = [40, 80, 120, 160];
	const connectionTimeoutMs = 400;
	const password = "never-logged-3c1f9a";
	let standIn: TcpStandIn | undefined;
	let lines: string[];

	const options = () => ({
		connectionTimeoutMs,
		retryDelaysMs,
		log: (line: string) => lines.push(line),
	});

	function urlWithPassword(databaseUrl: string, secret: string): string {
		const url = new URL(databaseUrl);
		url.password = secret;
		return url.toString();
	}

	beforeEach(() => {
		lines = [];
	});

	afterEach(async () => {
		await standIn?.close();
		standIn = undefined;
	});

	test.each<{ fault: ConnectionFault; logged: RegExp }>([
		{
			fault: "drop",
			logged:
				/(: Connection terminated unexpectedly| \(ECONNRESET\): \S+ ECONNRESET)/,
		},
		{ fault: "reset", logged: / \(ECONNRESET\): \S+ ECONNRESET/ },
		{
			fault: "hold",
			logged: /: Connection terminated due to connection timeout;/,
		},
	])(
		"applies every migration when the first two connections $fault",
		async ({ fault, logged }) => {
			const database = await createRetryScratchDatabase();
			standIn = await startTcpStandIn({
				faults: [fault, fault],
				forwardTo: urlFor(database),
			});

			await applyMigrations(
				urlThroughPort(urlFor(database), standIn.port),
				options(),
			);

			expect(await appliedMigrations(database)).toBe(journalEntries);
			expect(lines).toHaveLength(2);
			lines.forEach((line, index) => {
				expect(line).toMatch(
					new RegExp(`attempt ${index + 1} of 5 failed after \\d+\\.\\d s`),
				);
				expect(line).toMatch(logged);
			});
		},
	);

	test("gives up after five attempts against a server that never answers", async () => {
		standIn = await startTcpStandIn();
		const url = urlWithPassword(
			urlThroughPort(urlFor("bluprint"), standIn.port),
			password,
		);
		const startedAt = performance.now();

		await expect(applyMigrations(url, options())).rejects.toThrow(
			"Connection terminated due to connection timeout",
		);

		const elapsedMs = performance.now() - startedAt;
		expect(standIn.accepted()).toBe(attempts);
		expect(elapsedMs).toBeGreaterThanOrEqual(
			attempts * connectionTimeoutMs +
				retryDelaysMs.reduce((total, delay) => total + delay, 0),
		);
		expect(lines).toHaveLength(attempts);
		lines.forEach((line, index) => {
			expect(line).toContain(`attempt ${index + 1} of 5 failed after`);
			expect(line).toContain("Connection terminated due to connection timeout");
		});
		for (const line of lines) {
			expect(line).not.toContain(url);
			expect(line).not.toContain(password);
		}
	});

	test("rejects with the last connection error when the failures differ", async () => {
		standIn = await startTcpStandIn({
			faults: ["reset", "reset", "reset", "reset", "hold"],
		});

		await expect(
			applyMigrations(
				urlThroughPort(urlFor("bluprint"), standIn.port),
				options(),
			),
		).rejects.toThrow("Connection terminated due to connection timeout");

		expect(standIn.accepted()).toBe(attempts);
		expect(lines[0]).toContain("(ECONNRESET)");
	});

	test("gives up after five attempts against a localhost port that refuses connections", async () => {
		const localhost = new URL(urlFor("bluprint"));
		localhost.hostname = "localhost";
		localhost.port = String(await closedPort());
		const url = urlWithPassword(localhost.toString(), password);

		await expect(applyMigrations(url, options())).rejects.toMatchObject({
			code: "ECONNREFUSED",
		});

		expect(lines).toHaveLength(attempts);
		lines.forEach((line, index) => {
			expect(line).toMatch(
				new RegExp(
					`attempt ${index + 1} of 5 failed after \\d+\\.\\d s \\(ECONNREFUSED\\): connect ECONNREFUSED`,
				),
			);
		});
		for (const line of lines) {
			expect(line).not.toContain(url);
			expect(line).not.toContain(password);
		}
	});

	test.each([
		{ problem: "a wrong password", code: "28P01" },
		{ problem: "a database that does not exist", code: "3D000" },
	])(
		"fails on the first attempt with $problem, logging it without a retry",
		async ({ problem, code }) => {
			standIn = await startTcpStandIn({ forwardTo: urlFor("postgres") });
			const throughStandIn = urlThroughPort(urlFor("postgres"), standIn.port);
			const url =
				problem === "a wrong password"
					? urlWithPassword(throughStandIn, password)
					: urlThroughPort(
							urlFor(`bluprint_missing_${randomUUID().slice(0, 8)}`),
							standIn.port,
						);

			await expect(applyMigrations(url, options())).rejects.toMatchObject({
				code,
			});

			expect(standIn.accepted()).toBe(1);
			expect(lines).toHaveLength(1);
			expect(lines[0]).toMatch(
				new RegExp(
					`attempt 1 of 5 failed after \\d+\\.\\d s \\(${code}\\): .+; giving up$`,
				),
			);
			expect(lines[0]).not.toContain(url);
			expect(lines[0]).not.toContain(password);
		},
	);

	test("does not retry a migration that fails with a SQL error", async () => {
		const database = await createRetryScratchDatabase();
		await withClient(database, (client) =>
			client.query('CREATE TABLE "user" (id text PRIMARY KEY)'),
		);
		standIn = await startTcpStandIn({ forwardTo: urlFor(database) });

		await expect(
			applyMigrations(
				urlThroughPort(urlFor(database), standIn.port),
				options(),
			),
		).rejects.toMatchObject({ cause: { code: "42P07" } });

		expect(lines).toEqual([]);
		expect(standIn.sentToServer().split('CREATE TABLE "user"').length - 1).toBe(
			1,
		);
		expect(await appliedMigrations(database)).toBe(0);
	});
});
