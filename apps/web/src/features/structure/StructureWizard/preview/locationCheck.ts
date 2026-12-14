import type { Typology } from "@bluprint/shared";
import { isNumberedFloor } from "../../locations/floorLabel";
import { type CatalogTypology, catalogOf } from "../draft/typologyCatalog";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import type {
	Plan,
	PlanArea,
	PlanCommonArea,
	PlanFloor,
	PlanTower,
	PlanUnit,
} from "../plan/buildPlan";

type Target =
	| { section: "towers"; kind: "range"; tower: string; range: string }
	| { section: "towers"; kind: "tower"; tower: string }
	| { section: "types"; kind: "rule"; rule: string }
	| { section: "types"; kind: "rules" }
	| { section: "types"; kind: "typology"; typology: string }
	| { section: "areas" | "disciplines"; kind: "step" };

type Link = { text: string; target: Target };
type Row<T> = { value: T; link?: Link };
export interface LocationCheck {
	title: string;
	subtitle: string;
	path: Row<string>;
	typology: Row<string>;
	rooms: Row<string | string[]>;
	disciplines: Row<string>;
	reservation: Row<string>;
}

type Found =
	| { kind: "unit"; tower: PlanTower; floor: PlanFloor; location: PlanUnit }
	| {
			kind: "floorArea";
			tower: PlanTower;
			floor: PlanFloor;
			location: PlanArea;
	  }
	| { kind: "towerArea"; tower: PlanTower; location: PlanCommonArea }
	| { kind: "projectArea"; location: PlanCommonArea };

function findLocation(plan: Plan, address: string): Found | undefined {
	for (const tower of plan.towers) {
		for (const floor of tower.floors) {
			const unit = floor.units.find(({ key }) => key === address);
			if (unit) return { kind: "unit", tower, floor, location: unit };
			const area = floor.areas.find(({ key }) => key === address);
			if (area) return { kind: "floorArea", tower, floor, location: area };
		}
		const area = tower.areas.find(({ key }) => key === address);
		if (area) return { kind: "towerArea", tower, location: area };
	}
	const area = plan.projectAreas.find(({ key }) => key === address);
	return area ? { kind: "projectArea", location: area } : undefined;
}

const singleTowerHallLink = "Mudar na torre";
const areaLink: Link = {
	text: "Mudar em Áreas comuns",
	target: { section: "areas", kind: "step" },
};
const rulesLink: Link = {
	text: "Mudar em Onde se aplica",
	target: { section: "types", kind: "rules" },
};
const disciplinesLink: Link = {
	text: "Mudar em Disciplinas",
	target: { section: "disciplines", kind: "step" },
};

function joined(names: readonly string[]): string {
	if (names.length < 2) return names[0] ?? "";
	return `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

function pathOf(found: Found, single: boolean): string {
	const floor =
		found.kind === "unit" || found.kind === "floorArea"
			? found.floor
			: undefined;
	return [
		...(found.kind === "projectArea"
			? ["Da obra"]
			: single
				? []
				: [found.tower.name]),
		...(floor
			? [isNumberedFloor(floor.label) ? `${floor.label} andar` : floor.label]
			: []),
		found.location.name,
	].join(" › ");
}

function unitLinks(
	found: Extract<Found, { kind: "unit" }>,
	draft: WizardDraft,
	single: boolean,
): { path: Link; typology: Link } {
	const towerDraft = draft.towers.find(({ key }) => key === found.tower.key);
	const rangeIndex =
		towerDraft?.ranges.findIndex(({ key }) => key === found.location.range) ??
		-1;
	const ruleIndex = draft.rules.findIndex(
		({ key }) => key === found.location.rule,
	);
	return {
		path: {
			text: `Mudar na faixa ${rangeIndex + 1}${single ? "" : ` da ${found.tower.name}`}`,
			target: {
				section: "towers",
				kind: "range",
				tower: found.tower.key,
				range: found.location.range,
			},
		},
		typology:
			ruleIndex >= 0 && found.location.rule !== null
				? {
						text: `Mudar na regra ${ruleIndex + 1}`,
						target: {
							section: "types",
							kind: "rule",
							rule: found.location.rule,
						},
					}
				: rulesLink,
	};
}

function editLinks(
	found: Found,
	draft: WizardDraft,
	single: boolean,
): { path: Link; typology: Link } {
	if (found.kind === "unit") return unitLinks(found, draft, single);
	if (found.kind === "floorArea" && found.location.kind !== "floorArea") {
		const towerLink: Link = {
			text: single ? singleTowerHallLink : `Mudar na ${found.tower.name}`,
			target: { section: "towers", kind: "tower", tower: found.tower.key },
		};
		return { path: towerLink, typology: towerLink };
	}
	return { path: areaLink, typology: areaLink };
}

function roomLinkOf(typology: CatalogTypology | undefined): Link | undefined {
	return typology && !typology.existing
		? {
				text: `Mudar na ${typology.name.startsWith("Tipologia") ? "" : "tipologia "}${typology.name}`,
				target: {
					section: "types",
					kind: "typology",
					typology: typology.key,
				},
			}
		: undefined;
}

function disciplinesOf(
	address: string,
	disciplines: readonly { id: string; name: string }[],
	linkedDisciplines: ReadonlyMap<string, readonly string[]>,
): string {
	const selected = new Set(linkedDisciplines.get(address) ?? []);
	const names = disciplines
		.filter(({ id }) => selected.has(id))
		.map(({ name }) => name);
	return names.length
		? `${joined(names)}. Geral vale sempre.`
		: "Sem disciplina específica.";
}

export function locationCheck({
	address,
	plan,
	draft,
	existingTypologies,
	disciplines,
	linkedDisciplines,
	named,
}: {
	address: string;
	plan: Plan;
	draft: WizardDraft;
	existingTypologies: readonly Typology[];
	disciplines: readonly { id: string; name: string }[];
	linkedDisciplines: ReadonlyMap<string, readonly string[]>;
	named: boolean;
}): LocationCheck | undefined {
	const found = findLocation(plan, address);
	if (!found) return undefined;
	const { location } = found;
	const single = draft.extend ? !named : draft.towers.length === 1;
	const links = editLinks(found, draft, single);
	const typology = catalogOf(draft, existingTypologies).find(
		(item) => item.key === location.typologyKey,
	);
	const roomLink = roomLinkOf(typology);
	return {
		title: location.name,
		subtitle:
			found.kind === "unit"
				? "Unidade · só leitura, nada aqui é salvo"
				: "Área comum · só leitura, nada aqui é salvo",
		path: { value: pathOf(found, single), link: links.path },
		typology: {
			value: typology?.name ?? "Sem tipologia.",
			link: links.typology,
		},
		rooms: {
			value: typology?.rooms.length ? typology.rooms : "Sem cômodo.",
			...(roomLink ? { link: roomLink } : {}),
		},
		disciplines: {
			value: disciplinesOf(address, disciplines, linkedDisciplines),
			link: disciplinesLink,
		},
		reservation: {
			value:
				found.kind === "unit"
					? "Usa 1 da reserva."
					: "Usa 1 da reserva. É área comum: não tem número de apartamento nem status de venda.",
		},
	};
}
