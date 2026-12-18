import { randomBytes } from "node:crypto";
import {
	employeeEmail,
	employees,
	sociosOrganizations,
} from "./socios-directory";
import type { EmployeeKey } from "./socios-projects";

export interface SociosAccount {
	name: string;
	email: string;
	password: string;
	face?: EmployeeKey;
}

export function sociosAccounts(
	adminPasswords: Map<string, string>,
): SociosAccount[] {
	return sociosOrganizations.flatMap((organization) => [
		{
			...organization.admin,
			password: adminPasswords.get(organization.admin.email)!,
		},
		...employees.map((employee) => ({
			name: employee.name,
			email: employeeEmail(organization, employee),
			password: randomBytes(24).toString("base64url"),
			face: employee.key,
		})),
	]);
}
