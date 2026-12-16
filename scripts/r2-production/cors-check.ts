import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const WRITE_METHODS = ["POST", "PUT", "DELETE"] as const;
const OTHER_ORIGIN = "https://cors-check.invalid";

const corsFile = z.object({
	rules: z
		.array(
			z.object({
				allowed: z.object({
					origins: z.array(z.url()).nonempty(),
					methods: z
						.array(z.enum(["GET", "HEAD", ...WRITE_METHODS]))
						.nonempty(),
					headers: z.array(z.string()).default([]),
				}),
			}),
		)
		.nonempty(),
});

interface Preflight {
	origin: string;
	method: string;
	headers: string[];
	expectAllowed: boolean;
}

function plannedPreflights(
	rules: z.infer<typeof corsFile>["rules"],
): Preflight[] {
	const preflights: Preflight[] = [];
	for (const { allowed } of rules) {
		const { origins, methods, headers } = allowed;
		const refused = WRITE_METHODS.filter((m) => !methods.some((a) => a === m));
		for (const origin of origins) {
			for (const method of methods) {
				preflights.push({ origin, method, headers, expectAllowed: true });
			}
			for (const method of refused) {
				preflights.push({ origin, method, headers, expectAllowed: false });
			}
		}
		for (const method of methods) {
			preflights.push({
				origin: OTHER_ORIGIN,
				method,
				headers,
				expectAllowed: false,
			});
		}
	}
	return preflights;
}

async function isAllowed(url: string, preflight: Preflight): Promise<boolean> {
	const response = await fetch(url, {
		method: "OPTIONS",
		headers: {
			Origin: preflight.origin,
			"Access-Control-Request-Method": preflight.method,
			...(preflight.headers.length > 0 && {
				"Access-Control-Request-Headers": preflight.headers.join(","),
			}),
		},
	});
	const origin = response.headers.get("access-control-allow-origin");
	const methods = (response.headers.get("access-control-allow-methods") ?? "")
		.split(",")
		.map((m) => m.trim().toUpperCase());
	return (
		response.ok &&
		(origin === preflight.origin || origin === "*") &&
		methods.includes(preflight.method)
	);
}

async function main(): Promise<void> {
	const endpoint = process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT;
	const bucket = process.env.S3_BUCKET;
	if (!endpoint || !bucket) throw new Error("set S3_ENDPOINT and S3_BUCKET");
	const { rules } = corsFile.parse(
		JSON.parse(readFileSync(resolve(import.meta.dirname, "cors.json"), "utf8")),
	);
	const url = `${endpoint.replace(/\/$/, "")}/${bucket}/cors-check`;
	let failures = 0;
	for (const preflight of plannedPreflights(rules)) {
		const allowed = await isAllowed(url, preflight);
		const ok = allowed === preflight.expectAllowed;
		if (!ok) failures++;
		console.log(
			`cors-check: ${ok ? "ok  " : "FAIL"} ${preflight.method} from ${preflight.origin} ${allowed ? "allowed" : "refused"}`,
		);
	}
	if (failures > 0)
		throw new Error(
			`${failures} preflight(s) answered differently from cors.json`,
		);
	console.log("cors-check: every preflight matches cors.json.");
}

main().catch((error: unknown) => {
	console.error(
		`cors-check: ${error instanceof Error ? error.message : String(error)}`,
	);
	process.exit(1);
});
