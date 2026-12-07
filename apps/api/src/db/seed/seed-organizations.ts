import type { TransactionHost } from "@nestjs-cls/transactional";
import { eq } from "drizzle-orm";
import type { LicensesRepository } from "../../licenses/licenses.repository";
import type { OrganizationsRepository } from "../../organizations/organizations.repository";
import type { ProjectsRepository } from "../../projects/projects.repository";
import type { DatabaseAdapter } from "../database.module";
import { member, project, projectMember, projectUse } from "../schema";
import { organizations, type SeedOrganization } from "./fixture";
import { insertStructure } from "./seed-insert";

export interface SeedWriters {
	txHost: TransactionHost<DatabaseAdapter>;
	organizationsRepository: OrganizationsRepository;
	licensesRepository: LicensesRepository;
	projectsRepository: ProjectsRepository;
	userIdByEmail: Map<string, string>;
}

async function seedProject(
	{ txHost, projectsRepository, userIdByEmail }: SeedWriters,
	organizationId: string,
	seed: SeedOrganization["projects"][number],
): Promise<void> {
	const userId = (email: string) => userIdByEmail.get(email)!;
	const { id: projectId } = await projectsRepository.insert({
		organizationId,
		name: seed.name,
		reservedUnits: seed.reservedUnits,
		...(seed.delivered && {
			status: "delivered",
			deliveredBy: userId(seed.delivered.by),
			deliveredAt: seed.delivered.at,
		}),
	});

	if (seed.lastActivityAt) {
		await txHost.tx
			.update(project)
			.set({ lastActivityAt: seed.lastActivityAt })
			.where(eq(project.id, projectId));
	}

	if (seed.structure) {
		await insertStructure(txHost.tx, projectId, seed.structure);
	}

	for (const { email, role } of seed.members) {
		await txHost.tx
			.insert(projectMember)
			.values({ projectId, userId: userId(email), role });
	}

	for (const { email, at } of seed.uses ?? []) {
		await txHost.tx
			.insert(projectUse)
			.values({ projectId, userId: userId(email), lastUsedAt: at });
	}
}

export async function seedOrganizations(writers: SeedWriters): Promise<void> {
	for (const org of organizations) {
		const { id } = await writers.organizationsRepository.insert({
			name: org.name,
		});

		for (const units of org.licenses) {
			await writers.licensesRepository.insert(id, units);
		}

		for (const { email, role } of org.members) {
			await writers.txHost.tx.insert(member).values({
				organizationId: id,
				userId: writers.userIdByEmail.get(email)!,
				role,
			});
		}

		for (const seed of org.projects) {
			await seedProject(writers, id, seed);
		}
	}
}
