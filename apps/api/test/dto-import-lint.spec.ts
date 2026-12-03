import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const apiRoot = resolve(__dirname, "..");

const probe = `
import { Linter } from "eslint";
import tseslint from "typescript-eslint";
import config from "./eslint.config.mjs";

const block = config.find((entry) => entry.rules && entry.rules["no-restricted-syntax"]);
if (!block) {
  console.log(JSON.stringify({ missing: true }));
  process.exit(0);
}
const linter = new Linter({ configType: "flat" });
const base = [{
  files: ["**/*.ts"],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaVersion: "latest", sourceType: "module" },
  },
  rules: { "no-restricted-syntax": block.rules["no-restricted-syntax"] },
}];
const cases = {
  typeDto: 'import type { HealthQueryDto } from "./dto/health-query.dto";',
  inlineType: 'import { type HealthQueryDto } from "./dto/health-query.dto";',
  valueDto: 'import { HealthQueryDto } from "./dto/health-query.dto";',
  typeOther: 'import type { HealthResponse } from "@bluprint/shared";',
};
const counts = {};
for (const [name, code] of Object.entries(cases)) {
  counts[name] = linter.verify(code, base, { filename: "src/health/fixture.ts" })
    .filter((message) => message.ruleId === "no-restricted-syntax").length;
}
console.log(JSON.stringify({ missing: false, counts }));
`;

function restrictedCounts(): {
	missing: boolean;
	counts: Record<string, number>;
} {
	const result = spawnSync("node", ["--input-type=module", "-e", probe], {
		cwd: apiRoot,
		encoding: "utf8",
	});
	if (result.status !== 0) {
		throw new Error(result.stderr || result.stdout);
	}
	return JSON.parse(result.stdout) as {
		missing: boolean;
		counts: Record<string, number>;
	};
}

describe("DTO import lint", () => {
	test("refuses a type-only dto import, the approved lint rule", () => {
		const report = restrictedCounts();

		expect(report.missing).toBe(false);
		expect(report.counts.typeDto).toBe(1);
		expect(report.counts.inlineType).toBe(1);
		expect(report.counts.valueDto).toBe(0);
		expect(report.counts.typeOther).toBe(0);
	});
});
