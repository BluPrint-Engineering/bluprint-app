import {
	type Structure,
	TYPOLOGY_CHANGED,
	TYPOLOGY_NOT_FOUND,
	type Typology,
	type TypologyList,
} from "@bluprint/shared";
import { type ApiHandler, json } from "@/test/renderApp";
import { emptyStructure } from "./builders";
import { combine } from "./combine";
import { named, typologyId } from "./ids";
import { structureApi } from "./structure";
import type { Reply } from "./tree";

export function typologyOf(
	name: string,
	rooms: string[],
	usage: {
		locations?: number;
		changed?: number;
		locationType?: Typology["locationType"];
		version?: number;
	} = {},
): Typology {
	return {
		id: typologyId(name),
		name,
		locationType: usage.locationType ?? "unit",
		version: usage.version ?? 1,
		rooms: rooms.map(named),
		locationCount: usage.locations ?? 0,
		changedLocationCount: usage.changed ?? 0,
	};
}

export function typologiesApi(
	projectId: string,
	list: TypologyList = { typologies: [] },
): ApiHandler {
	return (url, init) =>
		url.pathname === `/api/projects/${projectId}/typologies` &&
		(init?.method ?? "GET") === "GET"
			? json(list)
			: undefined;
}

export function typologyProblem(status: number, code: string) {
	return json({ type: "about:blank", title: "Error", status, code }, status);
}

export interface TypologyWrite {
	method: string;
	path: string;
	body: unknown;
}

export function changed(
	found: Typology,
	body: Record<string, unknown>,
): Typology {
	const name = typeof body.name === "string" ? body.name : found.name;
	const rooms = Array.isArray(body.rooms)
		? (body.rooms as Typology["rooms"])
		: found.rooms;
	const same =
		name === found.name &&
		rooms.length === found.rooms.length &&
		rooms.every(
			(room, index) =>
				room.id === found.rooms[index]?.id &&
				room.name === found.rooms[index]?.name,
		);
	return same ? found : { ...found, name, rooms, version: found.version + 1 };
}

export function typologyServer(
	projectId: string,
	initial: Typology[],
	answer?: (write: TypologyWrite, attempt: number) => Reply | undefined,
) {
	const base = `/api/projects/${projectId}`;
	const writes: TypologyWrite[] = [];
	let typologies = initial;
	const handler: ApiHandler = (url, init) => {
		const list = `${base}/typologies`;
		if (url.pathname !== list && !url.pathname.startsWith(`${list}/`)) {
			return undefined;
		}
		const method = init?.method ?? "GET";
		if (method === "GET") {
			return url.pathname === list ? json({ typologies }) : undefined;
		}
		const body = init?.body
			? (JSON.parse(String(init.body)) as Record<string, unknown>)
			: null;
		const write = { method, path: url.pathname.slice(base.length), body };
		writes.push(write);
		const answered = answer?.(write, writes.length);
		if (answered) return answered;

		if (method === "POST" && url.pathname === list && body) {
			const existing = typologies.find((each) => each.id === body.id);
			if (existing) return json(existing, 201);
			const created: Typology = {
				id: String(body.id),
				name: String(body.name),
				locationType:
					body.locationType === "common_area" ? "common_area" : "unit",
				version: 1,
				rooms: (body.rooms as Typology["rooms"] | undefined) ?? [],
				locationCount: 0,
				changedLocationCount: 0,
			};
			typologies = [...typologies, created];
			return json(created, 201);
		}
		const id = url.pathname.slice(list.length + 1);
		const found = typologies.find((each) => each.id === id);
		if (!found) {
			return method === "PATCH"
				? typologyProblem(404, TYPOLOGY_NOT_FOUND)
				: undefined;
		}
		if (method === "PATCH" && body) {
			if (typeof body.version !== "number") {
				return typologyProblem(400, "VALIDATION_FAILED");
			}
			if (body.version !== found.version) {
				return typologyProblem(409, TYPOLOGY_CHANGED);
			}
			const typology = changed(found, body);
			typologies = typologies.map((each) => (each.id === id ? typology : each));
			return json({
				typology,
				updatedLocationCount: Array.isArray(body.rooms)
					? typology.locationCount
					: 0,
			});
		}
		if (method === "DELETE") {
			typologies = typologies.filter((each) => each.id !== id);
			return json({ typologies });
		}
		return undefined;
	};
	return {
		handler,
		writes,
		typologies: () => typologies,
		saveElsewhere(
			id: string,
			change: { name?: string; rooms?: Typology["rooms"] },
		) {
			typologies = typologies.map((each) =>
				each.id === id ? changed(each, change) : each,
			);
		},
		deleteElsewhere(id: string) {
			typologies = typologies.filter((each) => each.id !== id);
		},
	};
}

export function configurationSectionsApi(
	projectId: string,
	structure: Structure = emptyStructure,
	typologies: TypologyList = { typologies: [] },
): ApiHandler {
	return combine(
		structureApi(projectId, structure),
		typologiesApi(projectId, typologies),
	);
}
