import type { Typology } from "@bluprint/shared";
import type {
	Plan,
	PlanArea,
	PlanCommonArea,
	PlanFloor,
	PlanTower,
	PlanUnit,
} from "./buildPlan";
import { catalogOf } from "./typologyCatalog";
import type { WizardDraft } from "./wizardDraft";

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

export function locationCheck({
	address,
	plan,
	draft,
	existingTypologies,
	disciplines,
	linkedDisciplines,
}: {
	address: string;
	plan: Plan;
	draft: WizardDraft;
	existingTypologies: readonly Typology[];
	disciplines: readonly { id: string; name: string }[];
	linkedDisciplines: ReadonlyMap<string, readonly string[]>;
}): LocationCheck | undefined {
	const found = findLocation(plan, address);
	if (!found) return undefined;
	const { location } = found;
	const single = draft.towers.length === 1;
	const tower = found.kind === "projectArea" ? undefined : found.tower;
	const floor =
		found.kind === "unit" || found.kind === "floorArea"
			? found.floor
			: undefined;
	const parts = [
		...(found.kind === "projectArea"
			? ["Da obra"]
			: single || !tower
				? []
				: [tower.name]),
		...(floor
			? [floor.label === "Térreo" ? floor.label : `${floor.label} andar`]
			: []),
		location.name,
	];
	let pathLink: Link = areaLink;
	let typologyLink: Link = areaLink;
	if (found.kind === "unit") {
		const towerDraft = draft.towers.find(({ key }) => key === found.tower.key);
		const rangeIndex =
			towerDraft?.ranges.findIndex(({ key }) => key === found.location.range) ??
			-1;
		pathLink = {
			text: `Mudar na faixa ${rangeIndex + 1}${single ? "" : ` da ${found.tower.name}`}`,
			target: {
				section: "towers",
				kind: "range",
				tower: found.tower.key,
				range: found.location.range,
			},
		};
		const ruleIndex = draft.rules.findIndex(
			({ key }) => key === found.location.rule,
		);
		typologyLink =
			!found.location.conflict && ruleIndex >= 0 && found.location.rule !== null
				? {
						text: `Mudar na regra ${ruleIndex + 1}`,
						target: {
							section: "types",
							kind: "rule",
							rule: found.location.rule,
						},
					}
				: rulesLink;
	} else if (
		found.kind === "floorArea" &&
		found.location.kind !== "floorArea"
	) {
		pathLink = {
			text: single ? singleTowerHallLink : `Mudar na ${found.tower.name}`,
			target: { section: "towers", kind: "tower", tower: found.tower.key },
		};
		typologyLink = pathLink;
	}
	const key =
		found.kind === "unit" && found.location.conflict
			? null
			: location.typologyKey;
	const typology = catalogOf(draft, existingTypologies).find(
		(item) => item.key === key,
	);
	const roomLink: Link | undefined =
		typology && !typology.existing
			? {
					text: `Mudar na ${typology.name.startsWith("Tipologia") ? "" : "tipologia "}${typology.name}`,
					target: {
						section: "types",
						kind: "typology",
						typology: typology.key,
					},
				}
			: undefined;
	const selected = new Set(linkedDisciplines.get(address) ?? []);
	const names = disciplines
		.filter(({ id }) => selected.has(id))
		.map(({ name }) => name);
	return {
		title: location.name,
		subtitle:
			found.kind === "unit"
				? "Unidade · só leitura, nada aqui é salvo"
				: "Área comum · só leitura, nada aqui é salvo",
		path: { value: parts.join(" › "), link: pathLink },
		typology: { value: typology?.name ?? "Sem tipologia.", link: typologyLink },
		rooms: {
			value: typology?.rooms.length ? typology.rooms : "Sem cômodo.",
			...(roomLink ? { link: roomLink } : {}),
		},
		disciplines: {
			value: names.length
				? `${joined(names)}. Geral vale sempre.`
				: "Sem disciplina específica.",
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
