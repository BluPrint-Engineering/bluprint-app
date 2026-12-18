import {
	type DefaultRole,
	PEOPLE_SEARCH_LIMIT,
	type ProjectTeam,
	type TeamAdditionPerson,
	type TeamAdditionProject,
	teamAdditionSchema,
} from "@bluprint/shared";
import { project } from "@/test/projectsApi";
import { type ApiHandler, json } from "@/test/renderApp";
import type { Reply } from "@/test/structureApi/tree";
import { memberOf, teamOf, VIEWER_NAME } from "@/test/teamApi";
import { casaMoinhos } from "@/test/teamScreen";

const ADDITIONS = "/api/organization/team-additions";

export const CASA_MOINHOS: TeamAdditionProject = {
	id: casaMoinhos("admin").id,
	name: "Casa Moinhos",
};
export const RESIDENCIAL_AURORA: TeamAdditionProject = {
	id: project(42).id,
	name: "Residencial Aurora",
};
export const EDIFICIO_LAGO_SUL: TeamAdditionProject = {
	id: project(43).id,
	name: "Edifício Lago Sul",
};

const personOf = (name: string, role: DefaultRole): TeamAdditionPerson => ({
	...memberOf(name, role === "admin" ? "assistant" : role),
	role,
});

export const ORGANIZATION_PEOPLE: readonly TeamAdditionPerson[] = [
	personOf(VIEWER_NAME, "admin"),
	personOf("Carla Mendes", "admin"),
	personOf("Rafael Souza", "manager"),
	personOf("Marina Costa", "manager"),
	personOf("Paula Rocha", "assistant"),
	personOf("Tiago Almeida", "assistant"),
	personOf("Guilherme Moura", "assistant"),
	personOf("Bruno Teixeira", "assistant"),
];

const comparable = (text: string) =>
	text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export interface TeamAdditionWrite {
	people: { userId: string; role: "manager" | "assistant" }[];
	projectIds: string[];
}

export function teamAdditionsServer({
	people = ORGANIZATION_PEOPLE,
	emails = {},
	projects = [CASA_MOINHOS, RESIDENCIAL_AURORA],
	teams,
	answer,
}: {
	people?: readonly TeamAdditionPerson[];
	emails?: Readonly<Record<string, string>>;
	projects?: readonly TeamAdditionProject[];
	teams: Record<string, ProjectTeam>;
	answer?: (write: TeamAdditionWrite, attempt: number) => Reply | undefined;
}) {
	const current = { ...teams };
	const writes: TeamAdditionWrite[] = [];
	const searches: string[] = [];
	const projectReads = { count: 0 };

	function add(write: TeamAdditionWrite): Reply {
		const results = write.people.flatMap(({ userId, role }) =>
			write.projectIds.map((projectId) => {
				const team = current[projectId] ?? teamOf([]);
				const already = team.members.some((each) => each.userId === userId);
				if (!already) {
					const name = people.find((each) => each.userId === userId)?.name;
					const member = { userId, name: name ?? userId, image: null, role };
					current[projectId] = teamOf([...team.members, member], team.admins);
				}
				return {
					userId,
					projectId,
					outcome: already ? "already_member" : "added",
				};
			}),
		);
		return json({ results });
	}

	const handler: ApiHandler = (url, init) => {
		const method = init?.method ?? "GET";
		if (url.pathname === `${ADDITIONS}/people`) {
			const q = url.searchParams.get("q") ?? "";
			searches.push(q);
			const found = people
				.filter(
					({ name }) =>
						comparable(name).includes(comparable(q)) ||
						emails[comparable(q)] === name,
				)
				.slice(0, PEOPLE_SEARCH_LIMIT);
			return json({ people: found });
		}
		if (url.pathname === `${ADDITIONS}/projects`) {
			projectReads.count += 1;
			return json({ projects });
		}
		if (url.pathname === ADDITIONS && method === "POST") {
			const write = teamAdditionSchema.parse(JSON.parse(String(init?.body)));
			writes.push(write);
			return answer?.(write, writes.length) ?? add(write);
		}
		const team = /^\/api\/projects\/([^/]+)\/team$/.exec(url.pathname);
		const read = team?.[1] && current[team[1]];
		return read && method === "GET" ? json(read) : undefined;
	};

	return {
		handler,
		writes,
		searches,
		projectReads,
		teamOf: (projectId: string) => current[projectId],
	};
}
