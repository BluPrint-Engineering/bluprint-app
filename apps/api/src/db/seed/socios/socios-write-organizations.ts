import type { TransactionHost } from "@nestjs-cls/transactional";
import type { LicensesRepository } from "../../../licenses/licenses.repository";
import { member } from "../../../members/member.entity";
import { organization } from "../../../organizations/organization.entity";
import type { ProjectsRepository } from "../../../projects/projects.repository";
import type { DatabaseAdapter } from "../../database.module";
import {
	employeeEmail,
	employees,
	LICENSE_UNITS,
	sociosOrganizations,
} from "./socios-directory";
import { sociosProjects } from "./socios-projects";
import type { SeedStorage } from "./socios-storage";
import { type WrittenProject, writeProject } from "./socios-write-project";

export interface SociosWriters {
	txHost: TransactionHost<DatabaseAdapter>;
	licensesRepository: LicensesRepository;
	projectsRepository: ProjectsRepository;
	storage: SeedStorage;
	userIdByEmail: Map<string, string>;
	now: Date;
}

export async function writeSociosOrganizations(
	writers: SociosWriters,
): Promise<Map<string, WrittenProject[]>> {
	const written = new Map<string, WrittenProject[]>();
	for (const seed of sociosOrganizations) {
		await writers.txHost.tx
			.insert(organization)
			.values({ id: seed.id, name: seed.name });
		await writers.licensesRepository.insert(seed.id, LICENSE_UNITS);
		await writers.txHost.tx.insert(member).values([
			{
				organizationId: seed.id,
				userId: writers.userIdByEmail.get(seed.admin.email)!,
				role: "admin",
			},
			...employees.map((employee) => ({
				organizationId: seed.id,
				userId: writers.userIdByEmail.get(employeeEmail(seed, employee))!,
				role: employee.role,
			})),
		]);
		const projects: WrittenProject[] = [];
		for (const project of sociosProjects) {
			projects.push(await writeProject(writers, seed, project, seed.id));
		}
		written.set(seed.name, projects);
	}
	return written;
}
