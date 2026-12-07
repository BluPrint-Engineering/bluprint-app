import { people } from "./fixture";
import { assertOnlyTestAccounts, assertSameMigration } from "./seed-guards";

const host = "db.example.com";

describe("assertOnlyTestAccounts", () => {
	test.each([
		["an empty database", []],
		["every account the fixture seeds", people.map((person) => person.email)],
	])("lets %s be wiped", (_, emails) => {
		expect(() => assertOnlyTestAccounts(host, emails)).not.toThrow();
	});

	test.each([
		["a real domain", "marcos@construtoraexemplo.com.br"],
		["a domain that only contains .test", "marcos@obra.test.com.br"],
		["a domain that only ends in the letters test", "marcos@contest"],
	])("refuses one account on %s among test accounts", (_, email) => {
		const attempt = () =>
			assertOnlyTestAccounts(host, ["ana@horizonte.test", email]);

		expect(attempt).toThrow(/db\.example\.com.*1 account/);
		expect(attempt).not.toThrow(email);
	});
});

describe("assertSameMigration", () => {
	test("lets a database on the checkout's last migration be wiped", () => {
		expect(() =>
			assertSameMigration(host, 1795635822205, 1795635822205),
		).not.toThrow();
	});

	test.each([
		["has no applied migration", undefined, /no applied migration/],
		["is one migration behind", 1794939549023, /behind this checkout/],
		["is one migration ahead", 1795700000000, /ahead of this checkout/],
	])("refuses a database that %s", (_, appliedAt, reason) => {
		expect(() => assertSameMigration(host, appliedAt, 1795635822205)).toThrow(
			reason,
		);
	});
});
