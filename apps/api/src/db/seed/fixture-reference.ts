import type { SeedOrganization, SeedPerson } from "./fixture";
import {
	bosqueDasAraucarias,
	centroEmpresarialAtlantico,
	edificioBelaVista,
	edificioJardimEuropa,
	edificioPortoSeguro,
	edificioSolaris,
	parqueCentral,
	residencialIpanema,
	residencialMirante,
	residencialPrimavera,
	vilaDasFlores,
} from "./fixture-reference-structures";

const HOUR_MS = 60 * 60 * 1000;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const daysAgo = (days: number) => hoursAgo(days * 24);

const principal = "principal@referencia.test";
const renata = "gerente@referencia.test";
const tiago = "assistente@referencia.test";
const paulo = "paulo@referencia.test";
const silvia = "silvia@referencia.test";

export const referenciaPeople: SeedPerson[] = [
	{ name: "Conta Principal", email: principal },
	{ name: "Renata Gomes", email: renata },
	{ name: "Tiago Moura", email: tiago },
	{ name: "Paulo Vieira", email: paulo },
	{ name: "Sílvia Campos", email: silvia },
];

const manager = (email: string) => ({ email, role: "manager" as const });
const assistant = (email: string) => ({ email, role: "assistant" as const });
const usedByPrincipal = (at: Date) => [{ email: principal, at }];

const wizardTestMembers: SeedOrganization["projects"][number]["members"][] = [
	[manager(renata)],
	[manager(renata)],
	[assistant(tiago)],
	[],
	[],
	[],
	[],
	[],
];

const wizardTests = wizardTestMembers.map((members, index) => ({
	name: `Teste do assistente ${index + 1}`,
	reservedUnits: 300,
	lastActivityAt: daysAgo(index * 3 + 1),
	members,
	...(index === 0 && { uses: usedByPrincipal(hoursAgo(48)) }),
}));

export const referencia: SeedOrganization = {
	name: "Construtora Referência",
	licenses: [4000, 1500, 500],
	members: [
		{ email: principal, role: "admin" },
		{ email: renata, role: "manager" },
		{ email: tiago, role: "assistant" },
		{ email: paulo, role: "manager" },
		{ email: silvia, role: "manager" },
	],
	projects: [
		{
			name: "Parque Central",
			reservedUnits: 950,
			structure: parqueCentral,
			lastActivityAt: hoursAgo(5),
			uses: usedByPrincipal(hoursAgo(24)),
			members: [manager(paulo)],
		},
		{
			name: "Residencial Mirante",
			reservedUnits: 120,
			structure: residencialMirante,
			lastActivityAt: hoursAgo(1),
			uses: usedByPrincipal(hoursAgo(2)),
			members: [manager(renata), assistant(tiago)],
		},
		{
			name: "Centro Empresarial Atlântico",
			reservedUnits: 160,
			structure: centroEmpresarialAtlantico,
			lastActivityAt: daysAgo(6),
			members: [manager(silvia)],
		},
		{
			name: "Condomínio Vila das Flores",
			reservedUnits: 70,
			structure: vilaDasFlores,
			lastActivityAt: daysAgo(9),
			members: [manager(silvia)],
		},
		{
			name: "Edifício Jardim Europa",
			reservedUnits: 60,
			structure: edificioJardimEuropa,
			lastActivityAt: daysAgo(12),
			uses: usedByPrincipal(hoursAgo(96)),
			members: [manager(renata), assistant(tiago)],
		},
		{
			name: "Residencial Bosque das Araucárias",
			reservedUnits: 80,
			structure: bosqueDasAraucarias,
			lastActivityAt: daysAgo(15),
			members: [manager(renata)],
		},
		{
			name: "Edifício Bela Vista",
			reservedUnits: 25,
			structure: edificioBelaVista,
			lastActivityAt: daysAgo(27),
			members: [manager(paulo)],
		},
		{
			name: "Residencial Primavera",
			reservedUnits: 42,
			structure: residencialPrimavera,
			delivered: { by: renata, at: daysAgo(45) },
			lastActivityAt: daysAgo(47),
			members: [manager(renata)],
		},
		{
			name: "Edifício Solaris",
			reservedUnits: 25,
			structure: edificioSolaris,
			delivered: { by: paulo, at: daysAgo(70) },
			lastActivityAt: daysAgo(72),
			members: [manager(paulo)],
		},
		...wizardTests,
		{
			name: "Residencial Parque das Palmeiras · Fase 3 · Torres B e C",
			reservedUnits: 50,
			lastActivityAt: daysAgo(33),
			members: [],
		},
		{
			name: "Loteamento Campo Verde",
			reservedUnits: 0,
			lastActivityAt: daysAgo(88),
			members: [],
		},
		{
			name: "Edifício Porto Seguro",
			reservedUnits: 10,
			structure: edificioPortoSeguro,
			lastActivityAt: daysAgo(40),
			members: [manager(silvia)],
		},
		{
			name: "Edifício Monte Claro",
			reservedUnits: 40,
			lastActivityAt: daysAgo(56),
			members: [],
		},
		{
			name: "Residencial Ipanema",
			reservedUnits: 10,
			structure: residencialIpanema,
			lastActivityAt: daysAgo(63),
			members: [],
		},
	],
};
