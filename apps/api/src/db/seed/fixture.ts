import type { DefaultRole, EffectiveRole } from "@bluprint/shared";
import {
	casaMoinhos,
	condominioPortoBelo,
	edificioAurora,
	parqueDasAguas,
	verticeJardins,
	vilaNova,
} from "./fixture-structures";
import { referencia, referenciaPeople } from "./fixture-reference";
import type { SeedStructure } from "./seed-structure";

export const FIXTURE_PASSWORD = "canteiro-de-obras-azul";

export interface SeedPerson {
	name: string;
	email: string;
}

export const platformAdmin: SeedPerson = {
	name: "Suporte BluPrint",
	email: "suporte@bluprint.test",
};

interface SeedOrgMember {
	email: string;
	role: DefaultRole;
}

interface SeedProjectMember {
	email: string;
	role: EffectiveRole;
}

interface SeedDelivery {
	by: string;
	at: Date;
}

interface SeedProjectUse {
	email: string;
	at: Date;
}

interface SeedProject {
	name: string;
	reservedUnits: number;
	delivered?: SeedDelivery | undefined;
	lastActivityAt?: Date;
	uses?: SeedProjectUse[];
	members: SeedProjectMember[];
	structure?: SeedStructure;
}

export interface SeedOrganization {
	name: string;
	licenses: number[];
	members: SeedOrgMember[];
	projects: SeedProject[];
}

export const people: SeedPerson[] = [
	platformAdmin,
	{ name: "Ana Ribeiro", email: "ana@horizonte.test" },
	{ name: "Bruno Costa", email: "bruno@horizonte.test" },
	{ name: "Marina Teixeira", email: "marina@horizonte.test" },
	{ name: "Carla Mendes", email: "carla@horizonte.test" },
	{ name: "Diego Almeida", email: "diego@horizonte.test" },
	{ name: "Elisa Rocha", email: "elisa@horizonte.test" },
	{ name: "Fábio Lima", email: "fabio@horizonte.test" },
	{ name: "Gabriela Souza", email: "gabriela@horizonte.test" },
	{ name: "Heitor Barros", email: "heitor@horizonte.test" },
	{ name: "Igor Pereira", email: "igor@vertice.test" },
	{ name: "Júlia Nunes", email: "julia@vertice.test" },
	{ name: "Lucas Ferraz", email: "lucas@vertice.test" },
	{ name: "Karina Duarte", email: "karina@alfa.test" },
	{ name: "Helena Martins", email: "helena@consultoria.test" },
	...referenciaPeople,
];

export const organizations: SeedOrganization[] = [
	{
		name: "Construtora Horizonte",
		licenses: [1000, 200, 300],
		members: [
			{ email: "ana@horizonte.test", role: "admin" },
			{ email: "bruno@horizonte.test", role: "admin" },
			{ email: "marina@horizonte.test", role: "admin" },
			{ email: "carla@horizonte.test", role: "manager" },
			{ email: "diego@horizonte.test", role: "manager" },
			{ email: "elisa@horizonte.test", role: "assistant" },
			{ email: "fabio@horizonte.test", role: "assistant" },
			{ email: "gabriela@horizonte.test", role: "assistant" },
			{ email: "heitor@horizonte.test", role: "assistant" },
			{ email: "helena@consultoria.test", role: "assistant" },
		],
		projects: [
			{
				name: "Residencial Jardins",
				reservedUnits: 150,
				structure: casaMoinhos,
				members: [
					{ email: "carla@horizonte.test", role: "manager" },
					{ email: "diego@horizonte.test", role: "assistant" },
					{ email: "elisa@horizonte.test", role: "assistant" },
					{ email: "helena@consultoria.test", role: "assistant" },
				],
			},
			{
				name: "Edifício Aurora",
				reservedUnits: 90,
				structure: edificioAurora,
				members: [
					{ email: "carla@horizonte.test", role: "manager" },
					{ email: "diego@horizonte.test", role: "manager" },
					{ email: "elisa@horizonte.test", role: "assistant" },
					{ email: "fabio@horizonte.test", role: "assistant" },
				],
			},
			{ name: "Galpão Logístico Sul", reservedUnits: 20, members: [] },
			{
				name: "Condomínio Porto Belo",
				reservedUnits: 80,
				structure: condominioPortoBelo,
				members: [{ email: "diego@horizonte.test", role: "manager" }],
			},
			{ name: "Jardim das Acácias · Torre B", reservedUnits: 60, members: [] },
			{ name: "Residencial Ipê Amarelo", reservedUnits: 50, members: [] },
			{ name: "Edifício Maré Alta", reservedUnits: 70, members: [] },
			{
				name: "Parque das Águas · Fase 2",
				reservedUnits: 520,
				structure: parqueDasAguas,
				members: [],
			},
			{ name: "Villa Toscana", reservedUnits: 40, members: [] },
			{ name: "Edifício Solar do Campo", reservedUnits: 60, members: [] },
			{ name: "Residencial Jequitibá", reservedUnits: 50, members: [] },
			{ name: "Condomínio Recanto Verde", reservedUnits: 50, members: [] },
			{ name: "Edifício Pátio Central", reservedUnits: 60, members: [] },
			{ name: "Torre Atlântica", reservedUnits: 80, members: [] },
			{
				name: "Residencial Vila Nova",
				reservedUnits: 15,
				delivered: {
					by: "carla@horizonte.test",
					at: new Date("2026-09-18T14:30:00-03:00"),
				},
				structure: vilaNova,
				members: [
					{ email: "carla@horizonte.test", role: "manager" },
					{ email: "heitor@horizonte.test", role: "assistant" },
				],
			},
			{
				name: "Edifício Lagoa Azul",
				reservedUnits: 0,
				delivered: {
					by: "ana@horizonte.test",
					at: new Date("2026-07-03T10:00:00-03:00"),
				},
				members: [{ email: "heitor@horizonte.test", role: "assistant" }],
			},
			{
				name: "Condomínio Bela Vista",
				reservedUnits: 0,
				delivered: {
					by: "ana@horizonte.test",
					at: new Date("2026-05-20T16:45:00-03:00"),
				},
				members: [],
			},
		],
	},
	{
		name: "Vértice Engenharia",
		licenses: [126],
		members: [
			{ email: "igor@vertice.test", role: "admin" },
			{ email: "julia@vertice.test", role: "manager" },
			{ email: "lucas@vertice.test", role: "manager" },
		],
		projects: [
			{
				// same name as a Horizonte project, on purpose: proves tenant isolation reads organization_id
				name: "Residencial Jardins",
				reservedUnits: 6,
				structure: verticeJardins,
				members: [
					{ email: "julia@vertice.test", role: "manager" },
					{ email: "lucas@vertice.test", role: "assistant" },
				],
			},
			{
				name: "Torre Ipê",
				reservedUnits: 120,
				members: [{ email: "lucas@vertice.test", role: "manager" }],
			},
		],
	},
	{
		name: "Alfa Construções",
		licenses: [500],
		members: [{ email: "karina@alfa.test", role: "admin" }],
		projects: [],
	},
	referencia,
];
