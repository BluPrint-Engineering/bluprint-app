import {
	numberedFloors,
	type SeedDiscipline,
	type SeedFloor,
	type SeedStructure,
} from "../seed-structure";
import { type LayoutName, roomNames } from "./socios-layouts";

export const FINISHING = "Acabamento";
export const WATERPROOFING = "Impermeabilização";

const finishing: SeedDiscipline = { name: FINISHING, appliesEverywhere: true };

const entranceFloor = (areas: string[]): SeedFloor => ({
	name: "Térreo",
	units: [],
	commonAreas: areas,
});

const typology = (name: string, layout: LayoutName) => ({
	name,
	rooms: roomNames(layout),
});

export const aurora: SeedStructure = {
	typologies: [
		typology("2 dormitórios", "apto2d"),
		typology("3 dormitórios", "apto3d"),
	],
	typologyOf: ({ stack }) =>
		stack === 0 || stack === 3 ? "2 dormitórios" : "3 dormitórios",
	commonAreaRooms: {
		"Salão de festas": roomNames("salao"),
		"Hall de entrada": roomNames("hall"),
	},
	towers: [
		{
			name: "Torre única",
			floors: [
				entranceFloor(["Hall de entrada", "Salão de festas"]),
				...numberedFloors({ from: 1, to: 10, unitsPerFloor: 4 }),
			],
		},
	],
	disciplines: [finishing],
};

const mirantePlain = (name: string, hall: boolean) => ({
	name,
	floors: [
		entranceFloor(["Hall de entrada"]),
		...numberedFloors({ from: 1, to: 12, unitsPerFloor: 6, hall }),
	],
});

export const mirante: SeedStructure = {
	commonAreas: ["Piscina", "Academia"],
	typologies: [
		typology("Studio", "studio"),
		typology("1 dormitório", "apto1d"),
	],
	typologyOf: ({ stack }) => (stack % 2 === 0 ? "Studio" : "1 dormitório"),
	commonAreaRooms: {
		Piscina: roomNames("piscina"),
		Hall: roomNames("hall"),
		"Hall de entrada": roomNames("hall"),
	},
	towers: [mirantePlain("Torre A", true), mirantePlain("Torre B", false)],
	disciplines: [
		finishing,
		{
			name: WATERPROOFING,
			appliesEverywhere: false,
			hasOwnPlan: true,
			turnedOn: [{ name: "Piscina" }],
		},
	],
};

const houses = Array.from(
	{ length: 10 },
	(_, i) => `Casa ${String(i + 1).padStart(2, "0")}`,
);

export const jardimDasFlores: SeedStructure = {
	commonAreas: ["Portaria", "Clube"],
	typologies: [
		typology("Casa térrea", "casaTerrea"),
		typology("Sobrado", "sobrado"),
	],
	typologyOf: ({ stack }) => (stack % 2 === 0 ? "Casa térrea" : "Sobrado"),
	towers: ["Quadra A", "Quadra B", "Quadra C"].map((name) => ({
		name,
		floors: [{ name: "Térreo", units: houses }],
	})),
	disciplines: [finishing],
};

export const belaVista: SeedStructure = {
	typologies: [typology("2 dormitórios", "apto2d")],
	typologyOf: () => "2 dormitórios",
	towers: [
		{
			name: "Torre única",
			floors: numberedFloors({ from: 1, to: 6, unitsPerFloor: 4 }),
		},
	],
	disciplines: [finishing],
};
