import type { SociosOrganization } from "./socios-directory";
import type { SociosAccount } from "./socios-people";
import type { SociosTarget } from "./socios-target";
import type { SociosRun } from "./socios-run";

export function reportSocios(
	target: SociosTarget,
	run: SociosRun,
	accounts: SociosAccount[],
	organizations: SociosOrganization[],
): void {
	console.log(
		target.kind === "local"
			? "Seeded the sócios fixture on a local database."
			: `Seeded the sócios fixture on ${target.host}.`,
	);
	for (const organization of organizations) {
		const projects = run.written.get(organization.name) ?? [];
		const password =
			target.kind === "local"
				? `, password "${target.passwords.get(organization.admin.email)}"`
				: `, password from ${organization.passwordVariable}`;
		console.log(`${organization.name}: ${organization.admin.email}${password}`);
		for (const project of projects) {
			console.log(
				`  ${project.name}: ${project.units} units reserved, ${project.plans} plans, ${project.pins} pins`,
			);
		}
	}
	console.log(
		`Removed ${run.removedFiles} stored files of the erased rows${run.keptFiles > 0 ? `; ${run.keptFiles} could not be removed and stay in storage` : ""}.`,
	);
	const employees = accounts.length - organizations.length;
	console.log(
		`${accounts.length} accounts: ${organizations.length} test admins and ${employees} employees with random passwords.`,
	);
}
