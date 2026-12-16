import {
	CONTRACTOR_NAME_TAKEN,
	type Contractor,
	type Discipline,
	sameRoomName,
} from "@bluprint/shared";
import { type ApiHandler, json, problem } from "@/test/renderApp";
import { nextId } from "@/test/structureApi/ids";
import type { Reply } from "@/test/structureApi/tree";

export interface ContractorWrite {
	method: string;
	path: string;
	body: unknown;
}

export function contractorOf(
	name: string,
	{
		active = true,
		disciplines = [],
		pendingPins = 0,
	}: {
		active?: boolean;
		disciplines?: readonly Discipline[];
		pendingPins?: number;
	} = {},
): Contractor {
	return {
		id: nextId(),
		name,
		active,
		deactivatedAt: active ? null : "2026-11-03T13:00:00.000Z",
		deactivatedBy: active ? null : "u1",
		disciplineIds: disciplines.map(({ id }) => id),
		pendingPins,
	};
}

function listed(contractors: readonly Contractor[]) {
	return [...contractors].sort(
		(a, b) =>
			Number(b.active) - Number(a.active) || a.name.localeCompare(b.name),
	);
}

function bodyOf(init: RequestInit | undefined): Record<string, unknown> {
	return init?.body ? JSON.parse(String(init.body)) : {};
}

export function contractorServer(
	projectId: string,
	initial: readonly Contractor[],
	answer?: (write: ContractorWrite, attempt: number) => Reply | undefined,
) {
	let contractors = [...initial];
	const writes: ContractorWrite[] = [];
	const base = `/api/projects/${projectId}/contractors`;
	const one = new RegExp(`^${base}/([^/]+)(/deactivate|/reactivate)?$`);

	const taken = (name: string, except?: string) =>
		contractors.some(
			(each) => each.id !== except && sameRoomName(each.name, name),
		);
	const change = (id: string, edit: Partial<Contractor>) => {
		contractors = contractors.map((each) =>
			each.id === id ? { ...each, ...edit } : each,
		);
		return json(contractors.find((each) => each.id === id));
	};

	function write(url: URL, init: RequestInit | undefined): Reply {
		const body = bodyOf(init);
		if (url.pathname === base) {
			const name = String(body.name).trim();
			if (taken(name)) return problem(409, CONTRACTOR_NAME_TAKEN);
			const created = contractorOf(name);
			contractors = [...contractors, created];
			return json(created, 201);
		}
		const [, id = "", action] = one.exec(url.pathname) ?? [];
		if (action) {
			const active = action === "/reactivate";
			return change(id, {
				active,
				deactivatedAt: active ? null : "2026-12-16T09:00:00.000Z",
				deactivatedBy: active ? null : "u1",
			});
		}
		const name = typeof body.name === "string" ? body.name.trim() : undefined;
		if (name !== undefined && taken(name, id)) {
			return problem(409, CONTRACTOR_NAME_TAKEN);
		}
		return change(id, {
			...(name !== undefined && { name }),
			...(Array.isArray(body.disciplineIds) && {
				disciplineIds: body.disciplineIds.map(String),
			}),
		});
	}

	const handler: ApiHandler = (url, init) => {
		const method = init?.method ?? "GET";
		if (url.pathname === base && method === "GET") {
			return json({ items: listed(contractors) });
		}
		if (url.pathname !== base && !one.test(url.pathname)) return undefined;
		const recorded = { method, path: url.pathname, body: bodyOf(init) };
		writes.push(recorded);
		return answer?.(recorded, writes.length) ?? write(url, init);
	};

	return {
		handler,
		writes,
		contractors: () => listed(contractors),
	};
}

export function contractorListApi(
	projectId: string,
	contractors: readonly Contractor[] = [],
): ApiHandler {
	return contractorServer(projectId, contractors).handler;
}
