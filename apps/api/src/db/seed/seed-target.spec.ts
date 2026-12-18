import { FIXTURE_PASSWORD } from "./fixture";
import {
	checkRemotePassword,
	resolveSeedHost,
	resolveSeedTarget,
} from "./seed-target";

const url = (host: string) => `postgresql://u:p@${host}:5432/bluprint`;
const remote = "db.example.com";

describe("resolveSeedTarget, the local fixture", () => {
	test.each([["localhost"], ["127.0.0.1"], ["[::1]"]])(
		"seeds %s with the fixture password and no variables",
		(host) => {
			expect(resolveSeedTarget(url(host), {})).toEqual({
				password: FIXTURE_PASSWORD,
			});
		},
	);

	test("refuses a remote host even when it is confirmed, pointing at db:seed:socios", () => {
		expect(() =>
			resolveSeedTarget(url(remote), { SEED_ALLOW_HOST: remote }),
		).toThrow(/db\.example\.com.*db:seed:socios/);
	});
});

describe("resolveSeedTarget, CI's throwaway database service", () => {
	test("seeds the one host SEED_LOCAL_FIXTURE_HOST names, once SEED_ALLOW_HOST confirms it", () => {
		expect(
			resolveSeedTarget(url("postgres"), {
				SEED_ALLOW_HOST: "postgres",
				SEED_LOCAL_FIXTURE_HOST: "postgres",
			}),
		).toEqual({ password: FIXTURE_PASSWORD });
	});

	test("still refuses any other remote host", () => {
		expect(() =>
			resolveSeedTarget(url(remote), {
				SEED_ALLOW_HOST: remote,
				SEED_LOCAL_FIXTURE_HOST: "postgres",
			}),
		).toThrow(/db:seed:socios/);
	});
});

describe("resolveSeedHost", () => {
	test("refuses a remote host without SEED_ALLOW_HOST", () => {
		expect(() => resolveSeedHost(url(remote), {})).toThrow(/SEED_ALLOW_HOST/);
	});

	test("refuses a SEED_ALLOW_HOST that is not the database host", () => {
		expect(() =>
			resolveSeedHost(url(remote), { SEED_ALLOW_HOST: "staging.example.com" }),
		).toThrow(/SEED_ALLOW_HOST.*staging\.example\.com.*db\.example\.com/);
	});

	test("lets a confirmed remote host through", () => {
		expect(resolveSeedHost(url(remote), { SEED_ALLOW_HOST: remote })).toEqual({
			kind: "remote",
			host: remote,
		});
	});

	test.each([["host=db.example.com"], ["hostaddr=10.0.0.5"]])(
		"refuses a DATABASE_URL that overrides its host with ?%s",
		(query) => {
			expect(() => resolveSeedHost(`${url("localhost")}?${query}`, {})).toThrow(
				/DATABASE_URL/,
			);
		},
	);
});

describe("checkRemotePassword", () => {
	const login = { name: "Admin Teste", email: "teste.luca@bluprint.test" };

	test.each([[undefined], [""]])("refuses %j", (password) => {
		expect(() =>
			checkRemotePassword("SEED_PASSWORD_LUCA", remote, password, login),
		).toThrow(/SEED_PASSWORD_LUCA is required/);
	});

	test.each([
		["too short", "curta"],
		["too long", "x".repeat(65)],
		["guessable", "senha123"],
		["built on the login's e-mail", "teste.luca-teste.luca"],
	])("refuses a password that is %s without echoing it", (_, password) => {
		const attempt = () =>
			checkRemotePassword("SEED_PASSWORD_LUCA", remote, password, login);

		expect(attempt).toThrow(/SEED_PASSWORD_LUCA/);
		expect(attempt).not.toThrow(password);
	});

	test("returns a three-word password", () => {
		expect(
			checkRemotePassword(
				"SEED_PASSWORD_LUCA",
				remote,
				"prumo-telha-verde",
				login,
			),
		).toBe("prumo-telha-verde");
	});
});
