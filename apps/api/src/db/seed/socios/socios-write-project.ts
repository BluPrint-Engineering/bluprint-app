import type { TransactionHost } from "@nestjs-cls/transactional";
import { eq } from "drizzle-orm";
import type { ProjectsRepository } from "../../../projects/projects.repository";
import { projectMember } from "../../../project-members/project-member.entity";
import { project as projectTable } from "../../../projects/project.entity";
import type { DatabaseAdapter } from "../../database.module";
import { insertStructure } from "../seed-insert";
import {
	employeeEmail,
	employees,
	type SociosOrganization,
} from "./socios-directory";
import { readLookups } from "./socios-lookups";
import type { Author } from "./socios-pins";
import type { SociosProject } from "./socios-projects";
import type { SeedStorage } from "./socios-storage";
import { newFileBatch } from "./socios-write-files";
import { writeContractors, writePins } from "./socios-write-pins";
import { writePlans } from "./socios-write-plans";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ProjectWriters {
	txHost: TransactionHost<DatabaseAdapter>;
	projectsRepository: ProjectsRepository;
	storage: SeedStorage;
	userIdByEmail: Map<string, string>;
	now: Date;
}

export interface WrittenProject {
	name: string;
	units: number;
	plans: number;
	pins: number;
}

export async function writeProject(
	writers: ProjectWriters,
	organization: SociosOrganization,
	seed: SociosProject,
	organizationId: string,
): Promise<WrittenProject> {
	const { txHost, projectsRepository, storage, userIdByEmail, now } = writers;
	const db = txHost.tx;
	const userId = (author: Author) => {
		const email =
			author === "admin"
				? organization.admin.email
				: employeeEmail(
						organization,
						employees.find((employee) => employee.key === author)!,
					);
		return userIdByEmail.get(email)!;
	};
	const deliveredAt = seed.delivered
		? new Date(now.getTime() - seed.delivered.daysAgo * DAY_MS)
		: undefined;

	const { id: projectId } = await projectsRepository.insert({
		organizationId,
		name: seed.name,
		reservedUnits: seed.reservedUnits,
		...(seed.delivered && {
			status: "delivered",
			deliveredBy: userId(seed.delivered.by),
			deliveredAt: deliveredAt!,
		}),
	});
	await insertStructure(db, projectId, seed.structure);
	for (const key of [seed.manager, ...seed.assistants]) {
		await db.insert(projectMember).values({
			projectId,
			userId: userId(key),
			role: key === seed.manager ? "manager" : "assistant",
		});
	}

	const lookups = await readLookups(db, projectId);
	const files = newFileBatch(db, storage, projectId);
	const plans = await writePlans(db, files, {
		project: seed,
		projectId,
		lookups,
		uploader: userId(seed.manager),
		now,
	});
	const contractorIds = await writeContractors(
		db,
		seed,
		projectId,
		lookups,
		userId(seed.manager),
		now,
	);
	const pins = await writePins(db, files, {
		project: seed,
		projectId,
		lookups,
		plans,
		contractorIds,
		userId,
		now,
	});

	await db
		.update(projectTable)
		.set({
			createdAt: new Date(plans.firstUploadAt.getTime() - DAY_MS),
			lastActivityAt: deliveredAt ?? pins.lastEventAt,
		})
		.where(eq(projectTable.id, projectId));

	return {
		name: seed.name,
		units: seed.reservedUnits,
		plans: plans.count,
		pins: pins.count,
	};
}
