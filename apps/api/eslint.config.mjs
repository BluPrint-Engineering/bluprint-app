import js from "@eslint/js";
import prettier from "eslint-config-prettier/flat";
import globals from "globals";
import jsdoc from "eslint-plugin-jsdoc";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{ ignores: ["dist", "coverage", "seed-assets"] },
	js.configs.recommended,
	...tseslint.configs.recommendedTypeChecked,
	{
		plugins: { jsdoc },
		languageOptions: {
			globals: globals.node,
			parserOptions: {
				projectService: {
					// These sit outside tsconfig.json's `include: ["src", "test"]`.
					allowDefaultProject: ["drizzle.config.ts", "auth.config.ts"],
				},
				tsconfigRootDir: import.meta.dirname,
			},
		},
		rules: {
			// Never enable: `import type` on a decorated parameter's DTO erases the
			// value emitDecoratorMetadata writes to design:paramtypes, and DI then
			// fails at runtime, not at compile time.
			"@typescript-eslint/consistent-type-imports": "off",
			"no-restricted-syntax": [
				"error",
				{
					selector:
						"ImportDeclaration[importKind='type'][source.value=/\\.dto(\\.[cm]?[jt]s)?$/]",
					message:
						"Import a *.dto file as a value. import type erases the class dependency injection needs at runtime (ADR 0003).",
				},
				{
					selector:
						"ImportDeclaration[source.value=/\\.dto(\\.[cm]?[jt]s)?$/] > ImportSpecifier[importKind='type']",
					message:
						"Import a *.dto file as a value. import type erases the class dependency injection needs at runtime (ADR 0003).",
				},
			],
			// Already covered by tsc's noUnusedLocals/noUnusedParameters.
			"@typescript-eslint/no-unused-vars": "off",
			// see docs/adr/0048-hooks-enforce-agent-guardrails.md
			"jsdoc/informative-docs": "error",
			"max-lines": [
				"error",
				{ max: 300, skipBlankLines: true, skipComments: false },
			],
			"max-lines-per-function": [
				"error",
				{ max: 80, skipBlankLines: true, skipComments: false, IIFEs: true },
			],
		},
	},
	{
		files: ["**/*.spec.ts", "**/*.int-spec.ts", "test/**"],
		rules: {
			"max-lines": [
				"error",
				{ max: 500, skipBlankLines: true, skipComments: false },
			],
			"max-lines-per-function": "off",
		},
	},
	{
		files: ["**/*.int-spec.ts"],
		rules: {
			"no-restricted-properties": [
				"error",
				{
					property: "createNestApplication",
					message:
						"Boot through bootApp in test/boot-app.ts, which listens where Supertest calls (.claude/rules/api.md).",
				},
			],
		},
	},
	{
		files: ["**/*.spec.ts"],
		languageOptions: { globals: globals.jest },
	},
	{
		// This config file is not part of the tsconfig program.
		files: ["**/*.mjs"],
		extends: [tseslint.configs.disableTypeChecked],
	},
	prettier,
);
