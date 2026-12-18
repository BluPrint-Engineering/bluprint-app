import { FIXTURE_PASSWORD } from "../fixture";
import {
	assertRemoteStorage,
	checkRemotePassword,
	resolveSeedHost,
	type SeedEnv,
} from "../seed-target";
import {
	type SociosOrganization,
	sociosOrganizations,
} from "./socios-directory";

export type SociosEnv = SeedEnv & Record<string, string | undefined>;

export type SociosTarget =
	| { kind: "local"; passwords: Map<string, string> }
	| { kind: "remote"; host: string; passwords: Map<string, string> };

export function resolveSociosTarget(
	databaseUrl: string,
	env: SociosEnv,
	organizations: SociosOrganization[] = sociosOrganizations,
): SociosTarget {
	const host = resolveSeedHost(databaseUrl, env);
	if (host.kind === "local") {
		return {
			kind: "local",
			passwords: new Map(
				organizations.map(({ admin }) => [admin.email, FIXTURE_PASSWORD]),
			),
		};
	}
	assertRemoteStorage(host.host, env.S3_ENDPOINT);
	return {
		kind: "remote",
		host: host.host,
		passwords: new Map(
			organizations.map(({ admin, passwordVariable }) => [
				admin.email,
				checkRemotePassword(
					passwordVariable,
					host.host,
					env[passwordVariable],
					admin,
				),
			]),
		),
	};
}
