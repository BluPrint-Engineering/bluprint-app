import { assertSameMigration } from "./seed-guards";

const host = "db.example.com";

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
