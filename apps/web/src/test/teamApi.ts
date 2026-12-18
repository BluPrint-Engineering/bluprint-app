import {
	type EffectiveRole,
	type ProjectTeam,
	setTeamRoleSchema,
	type TeamAdmin,
	type TeamMember,
} from "@bluprint/shared";
import { type ApiHandler, json, signedIn } from "@/test/renderApp";
import type { Reply } from "@/test/structureApi/tree";

export const VIEWER_ID = signedIn.user.id;
export const VIEWER_NAME = signedIn.user.name;

export interface TeamWrite {
	method: string;
	userId: string;
	body: unknown;
}

const idOf = (name: string) =>
	name
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/\s+/g, "-");

export const memberOf = (name: string, role: EffectiveRole): TeamMember => ({
	userId: name === VIEWER_NAME ? VIEWER_ID : idOf(name),
	name,
	image: null,
	role,
});

export const adminOf = (name: string): TeamAdmin => ({
	userId: name === VIEWER_NAME ? VIEWER_ID : idOf(name),
	name,
	image: null,
});

const byName = (a: { name: string }, b: { name: string }) =>
	a.name.localeCompare(b.name, "pt-BR");

export function teamOf(
	members: readonly TeamMember[],
	admins: readonly TeamAdmin[] = [],
): ProjectTeam {
	const managers = members.filter(({ role }) => role === "manager");
	const assistants = members.filter(({ role }) => role === "assistant");
	return {
		members: [...managers.sort(byName), ...assistants.sort(byName)],
		admins: [...admins].sort(byName),
	};
}

const ASSISTANTS = [
	"Paula Rocha",
	"Tiago Almeida",
	"Diego Ramos",
	"Juliana Castro",
	"Marcos Vieira",
	"Renata Dias",
	"Lucas Martins",
];

export function casaMoinhosTeam(
	viewer: "admin" | "manager" | "assistant",
): ProjectTeam {
	const assistants = ASSISTANTS.map((name) => memberOf(name, "assistant"));
	if (viewer === "admin") {
		return teamOf(
			[memberOf("Rafael Souza", "manager"), ...assistants],
			[adminOf(VIEWER_NAME), adminOf("Carla Mendes")],
		);
	}
	if (viewer === "manager") {
		return teamOf(
			[memberOf(VIEWER_NAME, "manager"), ...assistants],
			[adminOf("Carla Mendes")],
		);
	}
	return teamOf(
		[
			memberOf("Rafael Souza", "manager"),
			memberOf(VIEWER_NAME, "assistant"),
			...assistants,
		],
		[adminOf("Carla Mendes")],
	);
}

function bodyOf(init: RequestInit | undefined): Record<string, unknown> {
	return init?.body ? JSON.parse(String(init.body)) : {};
}

export function teamServer(
	projectId: string,
	initial: ProjectTeam,
	answer?: (write: TeamWrite, attempt: number) => Reply | undefined,
) {
	let team = initial;
	const names = new Map(
		[...initial.members, ...initial.admins].map((each) => [
			each.userId,
			each.name,
		]),
	);
	const writes: TeamWrite[] = [];
	const base = `/api/projects/${projectId}/team`;
	const one = new RegExp(`^${base}/([^/]+)$`);

	function write({ method, userId, body }: TeamWrite): Reply {
		const others = team.members.filter((each) => each.userId !== userId);
		if (method === "DELETE") {
			team = teamOf(others, team.admins);
			return new Response(null, { status: 204 });
		}
		const { role } = setTeamRoleSchema.parse(body);
		const changed = {
			userId,
			name: names.get(userId) ?? userId,
			image: null,
			role,
		};
		team = teamOf([...others, changed], team.admins);
		return json(changed);
	}

	const handler: ApiHandler = (url, init) => {
		const method = init?.method ?? "GET";
		if (url.pathname === base && method === "GET") return json(team);
		const [, userId] = one.exec(url.pathname) ?? [];
		if (!userId) return undefined;
		const recorded = {
			method,
			userId: decodeURIComponent(userId),
			body: bodyOf(init),
		};
		writes.push(recorded);
		return answer?.(recorded, writes.length) ?? write(recorded);
	};

	return {
		handler,
		writes,
		team: () => team,
		replace: (next: ProjectTeam) => {
			team = next;
		},
	};
}
