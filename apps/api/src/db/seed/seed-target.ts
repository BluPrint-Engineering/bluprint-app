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
	SEED_LOCAL_FIXTURE_HOST?: string | undefined;
}

export function isLocalHostname(hostname: string): boolean {
	return LOCAL_HOSTNAMES.has(hostname);
}

export function resolveSeedHost(databaseUrl: string, env: SeedEnv): SeedHost {
	const { hostname, searchParams } = new URL(databaseUrl);
	if (searchParams.has("host") || searchParams.has("hostaddr")) {
		throw new Error(
			"Refusing to seed: DATABASE_URL must not override its host with ?host or ?hostaddr.",
		);
	}
	if (isLocalHostname(hostname)) return { kind: "local" };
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
	// CI seeds its own throwaway database service, which has a hostname but is not a remote database.
	if (target.kind === "remote" && env.SEED_LOCAL_FIXTURE_HOST !== target.host) {
		throw new Error(
			`Refusing to seed "${target.host}" with the local fixture: a remote database takes only db:seed:socios.`,
		);
	}
	return { password: FIXTURE_PASSWORD };
}

export function assertRemoteStorage(
	host: string,
	endpoint: string | undefined,
): void {
	if (endpoint && isLocalHostname(new URL(endpoint).hostname)) {
		throw new Error(
			`Refusing to seed "${host}": S3_ENDPOINT points at this computer, so the files would not reach the remote storage. Pass the S3_* variables of the remote bucket.`,
		);
	}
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
