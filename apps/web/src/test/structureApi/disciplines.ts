import {
	type CreateDiscipline,
	DISCIPLINE_LIMIT_REACHED,
	DISCIPLINE_NAME_TAKEN,
	type Discipline,
	disciplineApplies,
	EXTRA_DISCIPLINE_COLORS,
	type LocationDetail,
	type LocationRef,
	type Structure,
	sameRoomName,
} from "@bluprint/shared";
import { type ApiHandler, json } from "@/test/renderApp";
import { batchTargets } from "./batch";
import { nextId } from "./ids";
import { everyNode, type Named, type Reply } from "./tree";

export interface DisciplineWrite {
	locationId: string;
	disciplineId: string;
	applies: boolean;
}

export function disciplinesApi(
	projectId: string,
	details: Record<string, Partial<LocationDetail>>,
	answer?: (write: DisciplineWrite, attempt: number) => Reply | undefined,
) {
	const writes: DisciplineWrite[] = [];
	const pattern = new RegExp(
		`^/api/projects/${projectId}/locations/([^/]+)/disciplines/([^/]+)$`,
	);
	const handler: ApiHandler = (url, init) => {
		const match = pattern.exec(url.pathname);
		if (!match || init?.method !== "PUT") return undefined;
		const { applies } = JSON.parse(String(init.body)) as { applies: boolean };
		const write = {
			locationId: match[1] ?? "",
			disciplineId: match[2] ?? "",
			applies,
		};
		writes.push(write);
		const answered = answer?.(write, writes.length);
		if (answered) return answered;
		const disciplines = (details[write.locationId]?.disciplines ?? []).map(
			(each) => (each.id === write.disciplineId ? { ...each, applies } : each),
		);
		details[write.locationId] = { ...details[write.locationId], disciplines };
		return json({ disciplines });
	};
	return { handler, writes };
}

export function catalogDiscipline(
	name: string,
	options: Partial<Pick<Discipline, "id" | "type" | "appliesEverywhere">> = {},
): Discipline {
	const type = options.type ?? "extra";
	return {
		id: options.id ?? nextId(),
		name,
		color: type === "general" ? null : "#0D9488",
		type,
		hasOwnPlan: type !== "extra",
		appliesEverywhere: options.appliesEverywhere ?? type !== "general",
	};
}

export const baseCatalog = () => [
	catalogDiscipline("Geral", { type: "general" }),
	catalogDiscipline("Hidráulica", { type: "base" }),
	catalogDiscipline("Elétrica", { type: "base" }),
];

export function leavesUnder(
	structure: Structure,
	id: string,
): (Named & { type: LocationRef["type"] })[] {
	const nodes = everyNode(structure);
	const isLeaf = (node: { type: LocationRef["type"] }) =>
		node.type === "unit" || node.type === "common_area";
	const leaf = nodes.find((node) => node.id === id && isLeaf(node));
	if (leaf) return [leaf];
	const isTower = structure.towers.some((t) => t.id === id);
	const reached = new Set(
		batchTargets(structure, {
			type: isTower ? "tower" : "floor",
			locationId: id,
		}),
	);
	return nodes.filter((node) => reached.has(node.id));
}

export function subtreeDisciplines(
	structure: Structure,
	details: Record<string, Partial<LocationDetail>>,
	catalog: readonly Discipline[],
	id: string,
) {
	const leaves = leavesUnder(structure, id);
	return {
		disciplines: catalog
			.filter(({ type }) => type !== "general")
			.map((discipline) => ({
				id: discipline.id,
				locationIds: leaves
					.filter((leaf) =>
						disciplineApplies(
							leaf.type,
							discipline,
							details[leaf.id]?.disciplines?.find(
								(each) => each.id === discipline.id,
							)?.applies ?? null,
						),
					)
					.map((leaf) => leaf.id),
			})),
	};
}

export function catalogApi(
	projectId: string,
	structure: Structure,
	details: Record<string, Partial<LocationDetail>>,
	{
		catalog = baseCatalog(),
		answer,
	}: {
		catalog?: Discipline[];
		answer?: (body: CreateDiscipline, attempt: number) => Reply | undefined;
	} = {},
) {
	const created: CreateDiscipline[] = [];
	const path = `/api/projects/${projectId}/disciplines`;
	const subtree = new RegExp(
		`^/api/projects/${projectId}/locations/([^/]+)/subtree-disciplines$`,
	);
	const handler: ApiHandler = (url, init) => {
		const read = subtree.exec(url.pathname);
		if (read && (init?.method ?? "GET") === "GET") {
			return json(
				subtreeDisciplines(structure, details, catalog, read[1] ?? ""),
			);
		}
		if (url.pathname !== path) return undefined;
		if ((init?.method ?? "GET") === "GET") return json({ items: catalog });
		if (init?.method !== "POST") return undefined;
		const body = JSON.parse(String(init.body)) as CreateDiscipline;
		created.push(body);
		const answered = answer?.(body, created.length);
		if (answered) return answered;
		const again = catalog.find(({ id }) => id === body.id);
		if (again) return json(again, 201);
		const taken = catalog.find(({ name }) => sameRoomName(name, body.name));
		if (taken) {
			return json(
				{
					type: "about:blank",
					title: "Conflict",
					status: 409,
					code: DISCIPLINE_NAME_TAKEN,
					name: taken.name,
				},
				409,
			);
		}
		const extras = catalog.filter(({ type }) => type === "extra").length;
		if (extras >= EXTRA_DISCIPLINE_COLORS.length) {
			return json(
				{
					type: "about:blank",
					title: "Conflict",
					status: 409,
					code: DISCIPLINE_LIMIT_REACHED,
				},
				409,
			);
		}
		const discipline: Discipline = {
			...catalogDiscipline(body.name, {
				id: body.id,
				appliesEverywhere: body.appliesEverywhere,
			}),
			color: EXTRA_DISCIPLINE_COLORS[extras] ?? null,
		};
		catalog.push(discipline);
		for (const node of everyNode(structure)) {
			const applies =
				node.id === body.turnedOnAt ||
				(body.appliesEverywhere &&
					(node.type === "unit" || node.type === "common_area"));
			details[node.id] = {
				...details[node.id],
				disciplines: [
					...(details[node.id]?.disciplines ?? []),
					{ id: discipline.id, name: discipline.name, applies },
				],
			};
		}
		return json(discipline, 201);
	};
	return { handler, created, catalog };
}
