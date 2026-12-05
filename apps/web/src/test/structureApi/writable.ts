import {
	type CreateStructureRequest,
	LOCATION_NOT_FOUND,
	type LocationDetail,
	type MoveDirection,
	type OrganizationUnits,
	type ProjectSummary,
	type Structure,
	type SubtreeRooms,
} from "@bluprint/shared";
import { type ApiHandler, json } from "@/test/renderApp";
import { combine } from "./combine";
import { structureApi } from "./structure";
import {
	applyCreation,
	everyNode,
	locationsUnder,
	moveNode,
	type Reply,
	removeNode,
} from "./tree";

export interface WritableApiOptions {
	remaining?: number;
	subtreeRooms?: SubtreeRooms["locations"];
	organization?: OrganizationUnits;
	details?: Record<string, Partial<LocationDetail>>;
	remove?: (locationId: string, attempt: number) => Reply | undefined;
	move?: (
		locationId: string,
		direction: MoveDirection,
		attempt: number,
	) => Reply | undefined;
	create?: (body: CreateStructureRequest, attempt: number) => Reply | undefined;
	rename?: (
		locationId: string,
		name: string,
		attempt: number,
	) => Reply | undefined;
}

export function writableApi(
	initial: ProjectSummary,
	structure: Structure,
	options: WritableApiOptions = {},
) {
	const state = {
		summary: initial,
		units: {
			reserved: initial.units.reserved,
			remaining: options.remaining ?? 100,
		},
	};
	const created: CreateStructureRequest[] = [];
	const renamed: { locationId: string; name: string }[] = [];
	const roomsRead: string[] = [];
	const removed: string[] = [];
	const moved: { locationId: string; direction: MoveDirection }[] = [];
	const base = `/api/projects/${initial.id}`;
	const balance = () => ({
		reserved: state.units.reserved,
		used: state.units.reserved - state.units.remaining,
		remaining: state.units.remaining,
	});

	const handler: ApiHandler = combine(
		(url, init) => {
			if (url.pathname === "/api/organization/units") {
				return json(
					options.organization ?? {
						contracted: 500,
						reserved: 300,
						free: 200,
						reclaimable: 0,
					},
				);
			}
			if (url.pathname === base) return json(state.summary);
			if (url.pathname === `${base}/units`) {
				if (init?.method !== "PATCH") return json(balance());
				const { reserved } = JSON.parse(String(init.body)) as {
					reserved: number;
				};
				state.units = {
					reserved,
					remaining: state.units.remaining + reserved - state.units.reserved,
				};
				state.summary = {
					...state.summary,
					units: { reserved, used: reserved - state.units.remaining },
				};
				return json(state.summary);
			}
			if (url.pathname === `${base}/structure` && init?.method === "POST") {
				const body = JSON.parse(String(init.body)) as CreateStructureRequest;
				created.push(body);
				const answered = options.create?.(body, created.length);
				if (answered) return answered;
				applyCreation(structure, body);
				state.units.remaining -= body.locations.filter(
					(entry) => entry.type === "unit" || entry.type === "common_area",
				).length;
				const requested = (type: string) =>
					body.locations.filter((entry) => entry.type === type).length;
				return json(
					{
						counts: {
							towers: requested("tower"),
							floors: requested("floor"),
							units: requested("unit"),
							commonAreas: requested("common_area"),
						},
					},
					201,
				);
			}
			const below = new RegExp(
				`^${base}/locations/([^/]+)/subtree-rooms$`,
			).exec(url.pathname);
			if (below) {
				roomsRead.push(below[1] ?? "");
				const given = new Map(
					(options.subtreeRooms ?? []).map((entry) => [entry.id, entry]),
				);
				return json({
					locations: locationsUnder(structure, below[1] ?? "").map(
						(id) =>
							given.get(id) ?? {
								id,
								rooms: [],
								droppedRooms: [],
								disciplines: [],
							},
					),
				});
			}
			const moveTarget = new RegExp(`^${base}/locations/([^/]+)/move$`).exec(
				url.pathname,
			);
			if (moveTarget && init?.method === "POST") {
				const locationId = moveTarget[1] ?? "";
				const { direction } = JSON.parse(String(init.body)) as {
					direction: MoveDirection;
				};
				moved.push({ locationId, direction });
				const answered = options.move?.(locationId, direction, moved.length);
				if (answered) return answered;
				moveNode(structure, locationId, direction);
				const node = everyNode(structure).find((n) => n.id === locationId);
				return (
					node && json({ id: locationId, type: node.type, name: node.name })
				);
			}
			const target = new RegExp(`^${base}/locations/([^/]+)$`).exec(
				url.pathname,
			);
			if (target && init?.method === "DELETE") {
				const locationId = target[1] ?? "";
				removed.push(locationId);
				const answered = options.remove?.(locationId, removed.length);
				if (answered) return answered;
				const counts = removeNode(structure, locationId);
				if (!counts) {
					return json(
						{
							type: "about:blank",
							title: "Not Found",
							status: 404,
							code: LOCATION_NOT_FOUND,
						},
						404,
					);
				}
				state.units.remaining += counts.units + counts.commonAreas;
				return json({ outcome: "deleted", removed: counts });
			}
			if (target && init?.method === "PATCH") {
				const locationId = target[1] ?? "";
				const { name } = JSON.parse(String(init.body)) as { name: string };
				renamed.push({ locationId, name });
				const answered = options.rename?.(locationId, name, renamed.length);
				if (answered) return answered;
				const node = everyNode(structure).find((n) => n.id === locationId);
				if (!node) return undefined;
				const live = [
					...structure.commonAreas,
					...structure.towers,
					...structure.towers.flatMap((t) => [...t.commonAreas, ...t.floors]),
					...structure.towers.flatMap((t) =>
						t.floors.flatMap((f) => [...f.commonAreas, ...f.units]),
					),
				].find((n) => n.id === locationId);
				if (live) live.name = name;
				return json({ id: locationId, type: node.type, name });
			}
			return undefined;
		},
		structureApi(initial.id, structure, options.details),
	);

	return { handler, state, created, renamed, removed, moved, roomsRead };
}
