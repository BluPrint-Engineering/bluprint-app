import { contractorPool, type ContractorKey } from "./socios-contractors";
import type { LayoutName } from "./socios-layouts";
import type { PlanFileDiscipline } from "./socios-plan-files";
import {
	aurora,
	belaVista,
	jardimDasFlores,
	mirante,
} from "./socios-structures";
import type { SeedStructure } from "../seed-structure";
import { units } from "./socios-refs";

export type EmployeeKey =
	"marina" | "rafael" | "paula" | "diego" | "camila" | "bruno";

export interface PlanSpec {
	layout: LayoutName;
	discipline: PlanFileDiscipline;
	at: string[];
}

export interface PinSlot {
	at: string;
	layout: LayoutName;
	discipline: PlanFileDiscipline;
	count: number;
	onPreviousRevision?: boolean;
}

export interface SociosProject {
	name: string;
	structure: SeedStructure;
	reservedUnits: number;
	manager: EmployeeKey;
	assistants: EmployeeKey[];
	delivered?: { by: EmployeeKey; daysAgo: number };
	plans: PlanSpec[];
	previousRevision?: { layout: LayoutName; at: string };
	slots: PinSlot[];
	contractors: ContractorKey[];
	activityWindow: { fromDaysAgo: number; toDaysAgo: number };
}

const TWO_BEDROOMS = "2 dormitórios";
const THREE_BEDROOMS = "3 dormitórios";
const tower = "Torre única";
const unit = (floor: number, name: string) =>
	`${tower}/${floor}º andar/${name}`;

const auroraBase = units(aurora, {});
const auroraLowFloors = auroraBase.filter(
	({ floorNumber }) => floorNumber <= 4,
);
const salao = `${tower}/Térreo/Salão de festas`;

export const auroraProject: SociosProject = {
	name: "Residencial Aurora",
	structure: aurora,
	reservedUnits: 50,
	manager: "marina",
	assistants: ["paula", "diego"],
	plans: [
		{
			layout: "apto2d",
			discipline: "geral",
			at: auroraBase
				.filter((u) => u.typology === TWO_BEDROOMS)
				.map((u) => u.ref),
		},
		{
			layout: "apto3d",
			discipline: "geral",
			at: auroraBase
				.filter((u) => u.typology === THREE_BEDROOMS)
				.map((u) => u.ref),
		},
		...(["hidraulica", "eletrica"] as const).flatMap((discipline) => [
			{
				layout: "apto2d" as const,
				discipline,
				at: auroraLowFloors
					.filter((u) => u.typology === TWO_BEDROOMS)
					.map((u) => u.ref),
			},
			{
				layout: "apto3d" as const,
				discipline,
				at: auroraLowFloors
					.filter((u) => u.typology === THREE_BEDROOMS)
					.map((u) => u.ref),
			},
		]),
		{ layout: "salao", discipline: "geral", at: [salao] },
	],
	previousRevision: { layout: "apto2d", at: unit(1, "101") },
	slots: [
		{
			at: unit(1, "101"),
			layout: "apto2d",
			discipline: "geral",
			count: 1,
			onPreviousRevision: true,
		},
		{ at: unit(1, "101"), layout: "apto2d", discipline: "geral", count: 2 },
		{ at: unit(1, "102"), layout: "apto3d", discipline: "geral", count: 2 },
		{
			at: unit(1, "102"),
			layout: "apto3d",
			discipline: "hidraulica",
			count: 1,
		},
		{ at: unit(1, "103"), layout: "apto3d", discipline: "geral", count: 2 },
		{ at: unit(1, "104"), layout: "apto2d", discipline: "geral", count: 2 },
		{ at: unit(2, "201"), layout: "apto2d", discipline: "geral", count: 2 },
		{ at: unit(2, "201"), layout: "apto2d", discipline: "eletrica", count: 1 },
		{ at: unit(2, "202"), layout: "apto3d", discipline: "geral", count: 2 },
		{ at: unit(2, "203"), layout: "apto3d", discipline: "geral", count: 2 },
		{ at: unit(3, "301"), layout: "apto2d", discipline: "geral", count: 3 },
		{ at: unit(3, "302"), layout: "apto3d", discipline: "geral", count: 2 },
		{ at: unit(4, "401"), layout: "apto2d", discipline: "geral", count: 3 },
		{ at: unit(4, "402"), layout: "apto3d", discipline: "geral", count: 2 },
		{ at: salao, layout: "salao", discipline: "geral", count: 3 },
	],
	contractors: [
		"aquaprumo",
		"fioCerto",
		"voltaco",
		"rejunta",
		"calEPrumo",
		"reboco",
	],
	activityWindow: { fromDaysAgo: 28, toDaysAgo: 1 },
};

const mirantePlans = units(mirante, { tower: "Torre A" }).filter(
	({ floorNumber }) => floorNumber <= 3,
);
const mirantePiscina = "Piscina";
const mirantePins = (floor: number, name: string) =>
	`Torre A/${floor}º andar/${name}`;

export const miranteProject: SociosProject = {
	name: "Edifício Mirante",
	structure: mirante,
	reservedUnits: 160,
	manager: "marina",
	assistants: ["camila", "diego"],
	plans: [
		{
			layout: "studio",
			discipline: "geral",
			at: mirantePlans.filter((u) => u.typology === "Studio").map((u) => u.ref),
		},
		{
			layout: "apto1d",
			discipline: "geral",
			at: mirantePlans
				.filter((u) => u.typology === "1 dormitório")
				.map((u) => u.ref),
		},
		{ layout: "hall", discipline: "geral", at: ["Torre A/1º andar/Hall"] },
		{ layout: "piscina", discipline: "geral", at: [mirantePiscina] },
		{
			layout: "piscina",
			discipline: "impermeabilizacao",
			at: [mirantePiscina],
		},
	],
	slots: [
		{
			at: mirantePins(1, "101"),
			layout: "studio",
			discipline: "geral",
			count: 2,
		},
		{
			at: mirantePins(1, "102"),
			layout: "apto1d",
			discipline: "geral",
			count: 1,
		},
		{
			at: mirantePins(2, "201"),
			layout: "studio",
			discipline: "geral",
			count: 2,
		},
		{
			at: mirantePins(2, "202"),
			layout: "apto1d",
			discipline: "geral",
			count: 1,
		},
		{
			at: mirantePins(3, "301"),
			layout: "studio",
			discipline: "geral",
			count: 1,
		},
		{
			at: "Torre A/1º andar/Hall",
			layout: "hall",
			discipline: "geral",
			count: 2,
		},
		{ at: mirantePiscina, layout: "piscina", discipline: "geral", count: 1 },
		{
			at: mirantePiscina,
			layout: "piscina",
			discipline: "impermeabilizacao",
			count: 2,
		},
	],
	contractors: [
		"aquaprumo",
		"fioCerto",
		"rejunta",
		"calEPrumo",
		"selatudo",
		"reboco",
	],
	activityWindow: { fromDaysAgo: 26, toDaysAgo: 1 },
};

const jardimHouses = units(jardimDasFlores, {});
const house = (block: string, name: string) =>
	`Quadra ${block}/Térreo/Casa ${name}`;

export const jardimProject: SociosProject = {
	name: "Condomínio Jardim das Flores",
	structure: jardimDasFlores,
	reservedUnits: 40,
	manager: "rafael",
	assistants: ["bruno"],
	plans: [
		{
			layout: "casaTerrea",
			discipline: "geral",
			at: jardimHouses
				.filter((u) => u.typology === "Casa térrea")
				.map((u) => u.ref),
		},
		{
			layout: "sobrado",
			discipline: "geral",
			at: jardimHouses
				.filter((u) => u.typology === "Sobrado")
				.map((u) => u.ref),
		},
	],
	slots: [
		{
			at: house("A", "01"),
			layout: "casaTerrea",
			discipline: "geral",
			count: 2,
		},
		{ at: house("A", "02"), layout: "sobrado", discipline: "geral", count: 2 },
		{
			at: house("A", "03"),
			layout: "casaTerrea",
			discipline: "geral",
			count: 1,
		},
		{
			at: house("B", "01"),
			layout: "casaTerrea",
			discipline: "geral",
			count: 1,
		},
		{ at: house("B", "02"), layout: "sobrado", discipline: "geral", count: 1 },
		{ at: house("C", "04"), layout: "sobrado", discipline: "geral", count: 1 },
	],
	contractors: ["aquaprumo", "fioCerto", "rejunta", "calEPrumo", "esquadro"],
	activityWindow: { fromDaysAgo: 25, toDaysAgo: 2 },
};

const belaUnits = units(belaVista, {});

export const belaVistaProject: SociosProject = {
	name: "Residencial Bela Vista",
	structure: belaVista,
	reservedUnits: 24,
	manager: "rafael",
	assistants: [],
	delivered: { by: "rafael", daysAgo: 20 },
	plans: [
		{ layout: "apto2d", discipline: "geral", at: belaUnits.map((u) => u.ref) },
	],
	slots: [
		{ at: unit(1, "101"), layout: "apto2d", discipline: "geral", count: 2 },
		{ at: unit(1, "102"), layout: "apto2d", discipline: "geral", count: 1 },
		{ at: unit(1, "103"), layout: "apto2d", discipline: "geral", count: 1 },
		{ at: unit(2, "201"), layout: "apto2d", discipline: "geral", count: 2 },
		{ at: unit(2, "202"), layout: "apto2d", discipline: "geral", count: 1 },
		{ at: unit(3, "301"), layout: "apto2d", discipline: "geral", count: 1 },
		{ at: unit(3, "302"), layout: "apto2d", discipline: "geral", count: 1 },
		{ at: unit(4, "401"), layout: "apto2d", discipline: "geral", count: 1 },
	],
	contractors: ["aquaprumo", "tuboNorte", "fioCerto", "rejunta", "calEPrumo"],
	activityWindow: { fromDaysAgo: 30, toDaysAgo: 21 },
};

export const sociosProjects = [
	auroraProject,
	miranteProject,
	jardimProject,
	belaVistaProject,
];

export const contractorsOf = (project: SociosProject) =>
	project.contractors.map((key) => contractorPool[key]);
