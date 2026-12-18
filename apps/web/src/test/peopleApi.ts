import {
	type DefaultRole,
	type EffectiveRole,
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	type Person,
	type PersonProject,
	type TeamMember,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
	type ApiHandler,
	json,
	organization,
	problem,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

export const user = userEvent.setup({ delay: null });

export const ANA = signedIn.user.id;
export const CARLA = "Xk2mQ9vRt4LpZ8wN";
export const GUILHERME = "Hb7cY3nJq6TfV1sD";
export const JULIA = "Pw5eR8uKz2MgA4xC";
export const RAFAEL = "Lm9tB6hFy3QsE7vG";

const AURORA = "0190a000-0000-7000-8000-00000000000a";
const JARDINS = "0190a000-0000-7000-8000-00000000000b";
const ATLANTICA = "0190a000-0000-7000-8000-00000000000d";

function onProject(
	projectId: string,
	name: string,
	role: EffectiveRole,
	status: PersonProject["status"] = "active",
): PersonProject {
	return { projectId, name, role, status };
}

export function viewerOnly(): Person[] {
	return [
		{
			userId: ANA,
			name: signedIn.user.name,
			image: null,
			email: signedIn.user.email,
			role: "admin",
			projects: [],
		},
	];
}

export function crew(): Person[] {
	return [
		...viewerOnly(),
		{
			userId: CARLA,
			name: "Carla Mendes",
			image: null,
			email: "carla@horizonte.test",
			role: "assistant",
			projects: [onProject(AURORA, "Edifício Aurora", "assistant")],
		},
		{
			userId: GUILHERME,
			name: "Guilherme Araújo",
			image: null,
			email: "guilherme@horizonte.test",
			role: "manager",
			projects: [
				onProject(AURORA, "Edifício Aurora", "manager"),
				onProject(JARDINS, "Residencial Jardins", "assistant"),
				onProject(ATLANTICA, "Torre Atlântica", "manager", "delivered"),
			],
		},
		{
			userId: JULIA,
			name: "Júlia Pereira",
			image: null,
			email: "julia@horizonte.test",
			role: "assistant",
			projects: [],
		},
		{
			userId: RAFAEL,
			name: "Rafael Souza",
			image: null,
			email: "rafael@horizonte.test",
			role: "admin",
			projects: [],
		},
	];
}

export interface Call {
	method: string;
	path: string;
	body?: unknown;
}

type Answer = (call: Call) => Promise<Response> | undefined;

const PERSON_PATH = /^\/api\/organization\/people\/([^/]+)$/;
const TEAM_PATH = /^\/api\/projects\/([^/]+)\/team\/([^/]+)$/;

const noContent = () => Promise.resolve(new Response(null, { status: 204 }));

function personAnswer(people: Person[], userId: string, call: Call) {
	const index = people.findIndex((person) => person.userId === userId);
	const person = people[index];
	if (!person) return problem(404, PERSON_NOT_FOUND);
	if (call.method === "DELETE") {
		people.splice(index, 1);
		return noContent();
	}
	if (call.method === "PATCH") {
		if (person.role === "admin") return problem(409, PERSON_IS_ADMIN);
		const { role } = call.body as { role: DefaultRole };
		const saved = {
			...person,
			role,
			projects: role === "admin" ? [] : person.projects,
		};
		people[index] = saved;
		return json(saved);
	}
	return json(person);
}

function teamAnswer(
	people: Person[],
	catalog: Map<string, PersonProject>,
	[projectId, userId]: [string, string],
	call: Call,
) {
	const person = people.find((each) => each.userId === userId);
	const project = catalog.get(projectId);
	if (!person || !project) return problem(404, PERSON_NOT_FOUND);
	const others = person.projects.filter((each) => each.projectId !== projectId);
	if (call.method === "DELETE") {
		person.projects = others;
		return noContent();
	}
	const { role } = call.body as { role: EffectiveRole };
	person.projects = [...others, { ...project, role }].sort(
		(a, b) =>
			a.name.localeCompare(b.name, "pt-BR") ||
			a.projectId.localeCompare(b.projectId),
	);
	const member: TeamMember = {
		userId,
		name: person.name,
		image: person.image,
		role,
	};
	return json(member);
}

export function peopleApi(
	options: { people?: Person[]; answer?: Answer } = {},
) {
	const people = structuredClone(options.people ?? crew());
	const catalog = new Map(
		people.flatMap(({ projects }) =>
			projects.map((project) => [project.projectId, project] as const),
		),
	);
	const calls: Call[] = [];
	const handler: ApiHandler = (url, init) => {
		const path = url.pathname;
		const person = PERSON_PATH.exec(path);
		const team = TEAM_PATH.exec(path);
		if (path !== "/api/organization/people" && !person && !team) {
			return undefined;
		}
		const call: Call = {
			method: init?.method ?? "GET",
			path,
			body: init?.body ? JSON.parse(String(init.body)) : undefined,
		};
		calls.push(call);
		const answered = options.answer?.(call);
		if (answered) return answered;
		if (person?.[1]) {
			return personAnswer(people, decodeURIComponent(person[1]), call);
		}
		if (team?.[1] && team[2]) {
			const ids: [string, string] = [team[1], decodeURIComponent(team[2])];
			return teamAnswer(people, catalog, ids, call);
		}
		return json({
			people: people.map(({ projects, ...identity }) => ({
				...identity,
				projects: projects.map(({ projectId, name }) => ({ projectId, name })),
			})),
		});
	};
	const writes = () => calls.filter(({ method }) => method !== "GET");
	return { people, calls, writes, handler };
}

export function openPeople(
	path: string,
	options: {
		role?: DefaultRole;
		viewport?: "phone" | "desktop";
		people?: Person[];
		answer?: Answer;
		api?: ApiHandler;
	} = {},
) {
	setViewport(options.viewport ?? "desktop");
	const api = peopleApi(options);
	const stub = stubApi(signedIn, {
		organization: { ...organization, role: options.role ?? "admin" },
		api: (url, init) =>
			options.api?.(url, init) ??
			api.handler(url, init) ??
			(url.pathname === "/api/organization/invitations"
				? json({ invitations: [] })
				: undefined),
	});
	return { ...renderAt(path), ...stub, ...api };
}

export const personPath = (userId: string) => `/people/${userId}`;

export const SAVE_FAILED =
	"Não foi possível salvar. Confira sua conexão e tente de novo.";

export const failure = () => Promise.reject(new TypeError("Failed to fetch"));

export async function pick(menuName: string, itemName: string) {
	await user.click(await screen.findByRole("button", { name: menuName }));
	const menu = within(await screen.findByRole("menu"));
	await user.click(
		menu.queryByRole("menuitemradio", { name: itemName }) ??
			menu.getByRole("menuitem", { name: itemName }),
	);
}

export function rowOf(name: string): HTMLElement {
	const row = within(screen.getByRole("main"))
		.getByText(name, { selector: "span" })
		.closest("li");
	if (!row) throw new Error(`No row for ${name}`);
	return row;
}
