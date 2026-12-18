import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	isGuessablePassword,
} from "@bluprint/shared";
import { FIXTURE_PASSWORD } from "./fixture";

// URL.hostname keeps the brackets of an IPv6 literal
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type SeedHost = { kind: "local" } | { kind: "remote"; host: string };

export interface SeedEnv {
	SEED_ALLOW_HOST?: string | undefined;
}

export function resolveSeedHost(databaseUrl: string, env: SeedEnv): SeedHost {
	const { hostname, searchParams } = new URL(databaseUrl);
	if (searchParams.has("host") || searchParams.has("hostaddr")) {
		throw new Error(
			"Refusing to seed: DATABASE_URL must not override its host with ?host or ?hostaddr.",
		);
	}
	if (LOCAL_HOSTNAMES.has(hostname)) return { kind: "local" };
	if (!env.SEED_ALLOW_HOST) {
		throw new Error(
			`Refusing to seed "${hostname}": set SEED_ALLOW_HOST=${hostname} to confirm the remote target.`,
		);
	}
	if (env.SEED_ALLOW_HOST !== hostname) {
		throw new Error(
			`Refusing to seed: SEED_ALLOW_HOST is "${env.SEED_ALLOW_HOST}" but the DATABASE_URL host is "${hostname}".`,
		);
	}
	return { kind: "remote", host: hostname };
}

export function resolveSeedTarget(
	databaseUrl: string,
	env: SeedEnv,
): { password: string } {
	const target = resolveSeedHost(databaseUrl, env);
	if (target.kind === "remote") {
		throw new Error(
			`Refusing to seed "${target.host}" with the local fixture: a remote database takes only db:seed:socios.`,
		);
	}
	return { password: FIXTURE_PASSWORD };
}

export function checkRemotePassword(
	variable: string,
	host: string,
	password: string | undefined,
	login: { name: string; email: string },
): string {
	if (!password) {
		throw new Error(
			`Refusing to seed "${host}": ${variable} is required for a remote database.`,
		);
	}
	if (
		password.length < PASSWORD_MIN_LENGTH ||
		password.length > PASSWORD_MAX_LENGTH
	) {
		throw new Error(
			`Refusing to seed "${host}": ${variable} must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters.`,
		);
	}
	if (isGuessablePassword(password, login)) {
		throw new Error(
			`Refusing to seed "${host}": ${variable} is too easy to guess for ${login.email}.`,
		);
	}
	return password;
}
