import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const OTHER_ORIGIN = "https://cors-check.invalid";

const corsFile = z.object({
	rules: z
		.array(
			z.object({
				allowed: z.object({ origins: z.array(z.url()).nonempty() }),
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

// Only the origins come from cors.json: the methods are what the app needs, so a wrong
// methods list in the file fails here instead of redefining what passes.
function plannedPreflights(appOrigins: string[]): Preflight[] {
	return [
		...appOrigins.flatMap((origin) => [
			{ origin, method: "PUT", headers: ["content-type"], expectAllowed: true },
			{ origin, method: "GET", headers: [], expectAllowed: true },
			{ origin, method: "POST", headers: [], expectAllowed: false },
			{ origin, method: "DELETE", headers: [], expectAllowed: false },
		]),
		{
			origin: OTHER_ORIGIN,
			method: "PUT",
			headers: ["content-type"],
			expectAllowed: false,
		},
		{ origin: OTHER_ORIGIN, method: "GET", headers: [], expectAllowed: false },
	];
}

function listed(header: string | null): string[] {
	return (header ?? "")
		.split(",")
		.map((value) => value.trim().toLowerCase())
		.filter(Boolean);
}

type Answer = "allowed" | "allowed by wildcard" | "refused";

// A browser accepts a `*` as well as its own origin, so `*` counts as allowed when refusal is
// expected; when allowance is expected, only an answer echoing the requesting origin passes, as
// the rule names each of the app's origins and never `*`.
async function answerTo(url: string, preflight: Preflight): Promise<Answer> {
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
	const methods = listed(response.headers.get("access-control-allow-methods"));
	const headers = listed(response.headers.get("access-control-allow-headers"));
	const allowed =
		response.ok &&
		(origin === preflight.origin || origin === "*") &&
		(methods.includes(preflight.method.toLowerCase()) ||
			methods.includes("*")) &&
		preflight.headers.every(
			(h) => headers.includes(h) || headers.includes("*"),
		);
	if (!allowed) return "refused";
	return origin === preflight.origin ? "allowed" : "allowed by wildcard";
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
	for (const preflight of plannedPreflights(
		rules.flatMap((rule) => rule.allowed.origins),
	)) {
		const answer = await answerTo(url, preflight);
		const ok = answer === (preflight.expectAllowed ? "allowed" : "refused");
		if (!ok) failures++;
		console.log(
			`cors-check: ${ok ? "ok  " : "FAIL"} ${preflight.method} from ${preflight.origin} ${answer}`,
		);
	}
	if (failures > 0)
		throw new Error(
			`${failures} preflight(s) answered differently than expected`,
		);
	console.log(
		"cors-check: the app's origins may PUT and GET, nothing else gets through.",
	);
}

main().catch((error: unknown) => {
	console.error(
		`cors-check: ${error instanceof Error ? error.message : String(error)}`,
	);
	process.exit(1);
});
