import { apartmentRooms } from "./fixture-structures";
import {
	numberedFloors,
	referableLocations,
	sameTypology,
	type SeedFloor,
	type SeedStructure,
	type SeedTower,
} from "./seed-structure";

const entranceFloor = (area = "Hall de entrada"): SeedFloor => ({
	name: "Térreo",
	units: [],
	commonAreas: [area],
});

const standardBuilding = (towers: SeedTower[]): SeedStructure => ({
	...sameTypology("Padrão", apartmentRooms),
	towers,
});

const twoBedrooms = { name: "2 dormitórios", rooms: apartmentRooms };

const threeBedrooms = {
	name: "3 dormitórios",
	rooms: [
		"Sala",
		"Cozinha",
		"Área de serviço",
		"Banheiro social",
		"Suíte",
		"Dormitório 1",
		"Dormitório 2",
		"Sacada",
	],
};

const alternatingBedrooms = (stack: number) =>
	stack % 2 === 0 ? twoBedrooms.name : threeBedrooms.name;

export const parqueCentral: SeedStructure = {
	commonAreas: ["Portaria", "Piscina", "Academia", "Salão de festas"],
	typologies: [twoBedrooms, threeBedrooms],
	typologyOf: ({ stack }) => alternatingBedrooms(stack),
	towers: ["Torre 1", "Torre 2", "Torre 3", "Torre 4"].map((name) => ({
		name,
		floors: [
			entranceFloor(),
			...numberedFloors({ from: 1, to: 28, unitsPerFloor: 8 }),
		],
	})),
};

const miranteTorreA: SeedTower = {
	name: "Torre A",
	commonAreas: ["Salão de festas"],
	floors: [
		{ name: "Subsolo", units: [], commonAreas: ["Garagem"] },
		entranceFloor(),
		...numberedFloors({ from: 1, to: 5, unitsPerFloor: 4, hall: true }),
		...numberedFloors({ from: 6, to: 10, unitsPerFloor: 2, hall: true }),
		{ name: "Cobertura", units: ["1101", "1102"] },
	],
};

const miranteTorreB: SeedTower = {
	name: "Torre B",
	floors: numberedFloors({
		from: 1,
		to: 8,
		unitsPerFloor: 3,
		numbering: "letters",
		hall: true,
	}),
};

export const residencialMirante: SeedStructure = {
	towers: [miranteTorreA, miranteTorreB],
	commonAreas: ["Guarita", "Piscina"],
	typologies: [
		{ name: "Studio", rooms: ["Sala e quarto", "Cozinha", "Banheiro"] },
		twoBedrooms,
		threeBedrooms,
		{
			name: "Cobertura duplex",
			rooms: [
				"Sala de estar",
				"Sala de jantar",
				"Cozinha",
				"Lavabo",
				"Suíte master",
				"Suíte 2",
				"Terraço",
			],
		},
		{
			name: "Hall padrão",
			locationType: "common_area",
			rooms: ["Circulação", "Escada", "Elevadores"],
		},
		{
			name: "Salão de festas",
			locationType: "common_area",
			rooms: ["Cozinha", "Banheiro"],
		},
	],
	typologyOf: ({ tower, floor, name, stack }) => {
		if (floor === "Cobertura") return "Cobertura duplex";
		if (tower === "Torre A" && name === "304") return undefined;
		if (tower === "Torre B") return stack === 0 ? "Studio" : twoBedrooms.name;
		return alternatingBedrooms(stack);
	},
	commonAreaTypologyOf: ({ name }) =>
		name === "Hall"
			? "Hall padrão"
			: name === "Salão de festas"
				? "Salão de festas"
				: undefined,
	unitChanges: [
		{ tower: "Torre A", unit: "101", addedRooms: ["Home office"] },
		{ tower: "Torre A", unit: "102", droppedRooms: ["Sacada"] },
		{
			tower: "Torre A",
			unit: "201",
			renamedRooms: { "Área de serviço": "Lavanderia" },
		},
	],
	disciplines: [
		{
			name: "Pintura",
			appliesEverywhere: true,
			turnedOff: [
				{ tower: "Torre A", floor: "4º andar", name: "401" },
				{ tower: "Torre B", floor: "2º andar", name: "2A" },
			],
		},
		{
			name: "Impermeabilização",
			appliesEverywhere: false,
			turnedOn: [
				{ tower: "Torre A", floor: "Cobertura", name: "1101" },
				{ tower: "Torre A", floor: "Cobertura", name: "1102" },
				{ name: "Piscina" },
			],
		},
		{
			name: "Gás",
			appliesEverywhere: false,
			turnedOn: referableLocations({ towers: [miranteTorreA] }),
		},
	],
};

export const centroEmpresarialAtlantico: SeedStructure = {
	...sameTypology("Sala comercial", ["Sala", "Copa", "Banheiro"]),
	towers: [
		{
			name: "Torre A",
			floors: [
				{ name: "Térreo", units: [], commonAreas: ["Recepção", "Auditório"] },
				...numberedFloors({ from: 1, to: 15, unitsPerFloor: 10 }),
			],
		},
	],
};

const houses = Array.from(
	{ length: 20 },
	(_, i) => `Casa ${String(i + 1).padStart(2, "0")}`,
);

export const vilaDasFlores: SeedStructure = {
	commonAreas: ["Portaria", "Clube"],
	typologies: [
		{
			name: "Casa térrea",
			rooms: [
				"Sala",
				"Cozinha",
				"Área de serviço",
				"Banheiro",
				"Dormitório 1",
				"Dormitório 2",
				"Quintal",
			],
		},
		{
			name: "Sobrado",
			rooms: [
				"Sala",
				"Cozinha",
				"Lavabo",
				"Suíte",
				"Dormitório",
				"Banheiro",
				"Garagem",
			],
		},
	],
	typologyOf: ({ stack }) => (stack % 2 === 0 ? "Casa térrea" : "Sobrado"),
	towers: ["Quadra A", "Quadra B", "Quadra C"].map((name) => ({
		name,
		floors: [{ name: "Térreo", units: houses }],
	})),
};

export const edificioJardimEuropa = standardBuilding([
	{
		name: "Torre A",
		floors: [
			entranceFloor(),
			...numberedFloors({ from: 1, to: 12, unitsPerFloor: 4 }),
		],
	},
]);

export const bosqueDasAraucarias = standardBuilding([
	{
		name: "Torre A",
		floors: [
			...numberedFloors({ from: 1, to: 6, unitsPerFloor: 4 }),
			...numberedFloors({ from: 9, to: 10, unitsPerFloor: 4 }),
		],
	},
]);

export const edificioBelaVista = standardBuilding([
	{
		name: "Torre A",
		floors: [
			entranceFloor("Hall"),
			...numberedFloors({ from: 1, to: 6, unitsPerFloor: 4 }),
		],
	},
]);

export const residencialPrimavera = standardBuilding(
	["Torre A", "Torre B"].map((name) => ({
		name,
		floors: [
			entranceFloor(),
			...numberedFloors({ from: 1, to: 5, unitsPerFloor: 4 }),
		],
	})),
);

export const edificioSolaris = standardBuilding([
	{
		name: "Torre A",
		floors: [
			entranceFloor(),
			...numberedFloors({
				from: 1,
				to: 8,
				unitsPerFloor: 3,
				numbering: "letters",
			}),
		],
	},
]);

export const edificioPortoSeguro = standardBuilding([
	{
		name: "Torre A",
		floors: numberedFloors({ from: 1, to: 4, unitsPerFloor: 2 }),
	},
]);

export const residencialIpanema = standardBuilding([
	{
		name: "Torre A",
		floors: numberedFloors({ from: 1, to: 3, unitsPerFloor: 2 }),
	},
]);
