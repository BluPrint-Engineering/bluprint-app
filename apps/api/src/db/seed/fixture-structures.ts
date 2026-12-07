import {
	numberedFloors,
	sameTypology,
	type SeedStructure,
} from "./seed-structure";

export const apartmentRooms = [
	"Sala",
	"Cozinha",
	"Área de serviço",
	"Banheiro",
	"Dormitório 1",
	"Dormitório 2",
	"Sacada",
];

export const casaMoinhos: SeedStructure = {
	commonAreas: ["Guarita"],
	disciplines: [
		{
			name: "Pintura",
			appliesEverywhere: true,
			turnedOff: [{ tower: "Torre A", floor: "9º andar", name: "904" }],
		},
		{
			name: "Piscina",
			appliesEverywhere: false,
			turnedOn: [{ tower: "Torre A", name: "Salão de festas" }],
		},
	],
	typologies: [
		{ name: "Tipologia A", rooms: apartmentRooms },
		{
			name: "Tipologia B",
			rooms: [
				"Sala",
				"Cozinha",
				"Lavanderia",
				"Banheiro social",
				"Suíte",
				"Dormitório",
				"Varanda",
			],
		},
		{
			name: "Cobertura",
			rooms: [
				"Sala de estar",
				"Sala de jantar",
				"Cozinha",
				"Lavanderia",
				"Lavabo",
				"Suíte master",
				"Suíte 2",
				"Terraço",
			],
		},
		{ name: "Duplex", rooms: ["Sala", "Quarto", "Banheiro"] },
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
		{ name: "Corredor", locationType: "common_area", rooms: ["Circulação"] },
	],
	commonAreaTypologyOf: ({ name }) =>
		name === "Hall"
			? "Hall padrão"
			: name === "Salão de festas"
				? "Salão de festas"
				: undefined,
	commonAreaChanges: [
		{
			area: { tower: "Torre A", floor: "2º andar", name: "Hall" },
			addedRooms: ["Lixeira"],
			droppedRooms: ["Elevadores"],
			renamedRooms: { Circulação: "Corredor" },
		},
	],
	typologyOf: ({ tower, floor, name, stack }) => {
		if (floor === "Cobertura") return "Cobertura";
		if (tower === "Torre A" && name === "1204") return undefined;
		return stack % 2 === 0 ? "Tipologia A" : "Tipologia B";
	},
	unitChanges: [
		{
			tower: "Torre A",
			unit: "903",
			addedRooms: ["Home office"],
			droppedRooms: ["Sacada"],
			renamedRooms: { "Área de serviço": "Lavanderia" },
		},
		{ tower: "Torre A", unit: "902", droppedRooms: ["Varanda"] },
		{
			tower: "Torre A",
			unit: "1204",
			addedRooms: ["Sala", "Quarto", "Banheiro"],
		},
	],
	towers: [
		{
			name: "Torre A",
			commonAreas: ["Salão de festas"],
			floors: [
				{ name: "Subsolo", units: [], commonAreas: ["Garagem"] },
				{ name: "Térreo", units: [], commonAreas: ["Hall de entrada"] },
				...numberedFloors({ from: 1, to: 12, unitsPerFloor: 4, hall: true }),
				{
					name: "Cobertura",
					units: ["1301", "1302"],
					commonAreas: ["Terraço"],
				},
			],
		},
		{
			name: "Torre B",
			floors: numberedFloors({ from: 1, to: 10, unitsPerFloor: 2, hall: true }),
		},
	],
};

export const edificioAurora: SeedStructure = {
	...sameTypology("Apartamento", [
		"Sala",
		"Cozinha",
		"Banheiro",
		"Quarto",
		"Varanda",
	]),
	commonAreas: ["Salão de festas e espaço gourmet com churrasqueira coberta"],
	towers: [
		{
			name: "Torre A",
			floors: [
				{ name: "Térreo", units: [], commonAreas: ["Hall de entrada"] },
				...numberedFloors({
					from: 1,
					to: 8,
					unitsPerFloor: 3,
					numbering: "letters",
				}),
			],
		},
	],
};

export const parqueDasAguas: SeedStructure = {
	...sameTypology("Padrão", apartmentRooms),
	towers: ["Torre A", "Torre B", "Torre C"].map((name) => ({
		name,
		floors: [
			{ name: "Térreo", units: [], commonAreas: ["Hall de entrada"] },
			...numberedFloors({ from: 1, to: 21, unitsPerFloor: 8 }),
		],
	})),
};

export const condominioPortoBelo: SeedStructure = {
	towers: [
		{
			name: "Torre A",
			floors: numberedFloors({ from: 1, to: 4, unitsPerFloor: 4 }),
		},
		{ name: "Torre B", floors: [], commonAreas: ["Salão de festas"] },
	],
};

export const vilaNova: SeedStructure = {
	...sameTypology("Tipologia A", apartmentRooms),
	commonAreas: ["Guarita"],
	towers: ["Torre A", "Torre B"].map((name) => ({
		name,
		floors: [
			{ name: "Térreo", units: [], commonAreas: ["Hall de entrada"] },
			...numberedFloors({ from: 1, to: 3, unitsPerFloor: 2 }),
		],
	})),
};

export const verticeJardins: SeedStructure = {
	...sameTypology("Tipologia A", apartmentRooms),
	towers: [
		{
			name: "Torre A",
			floors: numberedFloors({ from: 1, to: 3, unitsPerFloor: 2 }),
		},
	],
};
