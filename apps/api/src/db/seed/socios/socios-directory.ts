import type { SeedPerson } from "../fixture";
import type { EmployeeKey } from "./socios-projects";

export type SociosOrganizationKey = "guilherme" | "nicola" | "luca";

export interface SociosOrganization {
	key: SociosOrganizationKey;
	id: string;
	name: string;
	admin: SeedPerson;
	passwordVariable: string;
}

export interface Employee {
	key: EmployeeKey;
	name: string;
	role: "manager" | "assistant";
}

export const LICENSE_UNITS = 3000;

export const sociosOrganizations: SociosOrganization[] = [
	{
		key: "guilherme",
		id: "019b3a00-0000-7000-8000-000000000001",
		name: "Construtora Guilherme",
		admin: { name: "Admin Teste", email: "teste.guilherme@bluprint.test" },
		passwordVariable: "SEED_PASSWORD_GUILHERME",
	},
	{
		key: "nicola",
		id: "019b3a00-0000-7000-8000-000000000002",
		name: "Construtora Nicola",
		admin: { name: "Admin Teste", email: "teste.nicola@bluprint.test" },
		passwordVariable: "SEED_PASSWORD_NICOLA",
	},
	{
		key: "luca",
		id: "019b3a00-0000-7000-8000-000000000003",
		name: "Construtora Luca",
		admin: { name: "Admin Teste", email: "teste.luca@bluprint.test" },
		passwordVariable: "SEED_PASSWORD_LUCA",
	},
];

export const employees: Employee[] = [
	{ key: "marina", name: "Marina Teixeira", role: "manager" },
	{ key: "rafael", name: "Rafael Duarte", role: "manager" },
	{ key: "paula", name: "Paula Nogueira", role: "assistant" },
	{ key: "diego", name: "Diego Almeida", role: "assistant" },
	{ key: "camila", name: "Camila Rocha", role: "assistant" },
	{ key: "bruno", name: "Bruno Costa", role: "assistant" },
];

export const employeeEmail = (
	organization: SociosOrganization,
	employee: Employee,
) => `${employee.key}@construtora-${organization.key}.test`;
