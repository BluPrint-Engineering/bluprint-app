import { FIXTURE_PASSWORD } from "../fixture";
import { sociosOrganizations } from "./socios-directory";
import { resolveSociosTarget } from "./socios-target";

const url = (host: string) => `postgresql://u:p@${host}:5432/bluprint`;
const remote = "db.example.com";
const passwords = {
	SEED_PASSWORD_GUILHERME: "prumo-telha-verde",
	SEED_PASSWORD_NICOLA: "cimento-janela-azul",
	SEED_PASSWORD_LUCA: "andaime-tijolo-laranja",
};

describe("resolveSociosTarget", () => {
	test("seeds a local database with the fixture password for every login", () => {
		const target = resolveSociosTarget(url("localhost"), {});

		expect(target.kind).toBe("local");
		expect([...target.passwords.values()]).toEqual([
			FIXTURE_PASSWORD,
			FIXTURE_PASSWORD,
			FIXTURE_PASSWORD,
		]);
	});

	test("gives each remote login the password of its own variable", () => {
		const target = resolveSociosTarget(url(remote), {
			SEED_ALLOW_HOST: remote,
			...passwords,
		});

		expect(target).toEqual({
			kind: "remote",
			host: remote,
			passwords: new Map([
				["teste.guilherme@bluprint.test", passwords.SEED_PASSWORD_GUILHERME],
				["teste.nicola@bluprint.test", passwords.SEED_PASSWORD_NICOLA],
				["teste.luca@bluprint.test", passwords.SEED_PASSWORD_LUCA],
			]),
		});
	});

	test.each(sociosOrganizations)(
		"refuses a remote host while $passwordVariable is missing, naming it",
		({ passwordVariable }) => {
			const { [passwordVariable]: _left, ...others } = passwords as Record<
				string,
				string
			>;

			expect(() =>
				resolveSociosTarget(url(remote), {
					SEED_ALLOW_HOST: remote,
					...others,
				}),
			).toThrow(new RegExp(`${passwordVariable} is required`));
		},
	);

	test("refuses a remote host that SEED_ALLOW_HOST does not confirm", () => {
		expect(() => resolveSociosTarget(url(remote), passwords)).toThrow(
			/SEED_ALLOW_HOST/,
		);
	});

	test("refuses a weak password for one login without echoing it", () => {
		const attempt = () =>
			resolveSociosTarget(url(remote), {
				SEED_ALLOW_HOST: remote,
				...passwords,
				SEED_PASSWORD_NICOLA: "senha123",
			});

		expect(attempt).toThrow(/SEED_PASSWORD_NICOLA/);
		expect(attempt).not.toThrow("senha123");
	});

	test.each([["http://localhost:8333"], ["http://127.0.0.1:8333"]])(
		"refuses a remote database while S3_ENDPOINT is %s, so files cannot land in the local emulator",
		(endpoint) => {
			expect(() =>
				resolveSociosTarget(url(remote), {
					SEED_ALLOW_HOST: remote,
					S3_ENDPOINT: endpoint,
					...passwords,
				}),
			).toThrow(/S3_ENDPOINT/);
		},
	);

	test("lets a remote database through with the remote bucket's endpoint", () => {
		const target = resolveSociosTarget(url(remote), {
			SEED_ALLOW_HOST: remote,
			S3_ENDPOINT: "https://abc123.r2.cloudflarestorage.com",
			...passwords,
		});

		expect(target.kind).toBe("remote");
	});
});
