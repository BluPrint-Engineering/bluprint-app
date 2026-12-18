import { inArray } from "drizzle-orm";
import { plan } from "../../../plans/plan.entity";
import { uuidV7 } from "../../../profile/photo/uuid-v7";
import { location } from "../../../structure/location.entity";
import type { Database } from "../../database.module";
import { planAsset } from "./socios-assets";
import type { LayoutName } from "./socios-layouts";
import type { ProjectLookups } from "./socios-lookups";
import { type PlanFileDiscipline, planFileOf } from "./socios-plan-files";
import type { SociosProject } from "./socios-projects";
import type { FileBatch } from "./socios-write-files";

const DAY_MS = 24 * 60 * 60 * 1000;

const PLAN_NAMES: Record<PlanFileDiscipline, string> = {
	geral: "Planta geral",
	hidraulica: "Planta hidráulica",
	eletrica: "Planta elétrica",
	impermeabilizacao: "Planta de impermeabilização",
};

const DISCIPLINE_NAMES: Record<PlanFileDiscipline, string> = {
	geral: "Geral",
	hidraulica: "Hidráulica",
	eletrica: "Elétrica",
	impermeabilizacao: "Impermeabilização",
};

export const planKey = (
	layout: LayoutName,
	discipline: PlanFileDiscipline,
	locationRef: string,
	previous = false,
) =>
	`${layout}|${discipline}|${locationRef}|${previous ? "previous" : "current"}`;

interface PlanWrite {
	layout: LayoutName;
	discipline: PlanFileDiscipline;
	ref: string;
	at: Date;
	previous: boolean;
	supersededAt: Date | null;
}

function planWrites(project: SociosProject, now: Date): PlanWrite[] {
	const { fromDaysAgo } = project.activityWindow;
	const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
	const revision = project.previousRevision;
	const revisedAt = daysAgo(fromDaysAgo - 0.5);
	const writes: PlanWrite[] = project.plans.flatMap((spec) =>
		spec.at.map((ref) => ({
			layout: spec.layout,
			discipline: spec.discipline,
			ref,
			at:
				revision?.at === ref && spec.discipline === "geral"
					? revisedAt
					: daysAgo(fromDaysAgo + 1),
			previous: false,
			supersededAt: null,
		})),
	);
	if (revision) {
		writes.push({
			layout: revision.layout,
			discipline: "geral",
			ref: revision.at,
			at: daysAgo(fromDaysAgo + 6),
			previous: true,
			supersededAt: revisedAt,
		});
	}
	return writes;
}

export interface WrittenPlans {
	planIdOf: (key: string) => string;
	locationIdsWithPlans: string[];
	count: number;
	firstUploadAt: Date;
}

export async function writePlans(
	db: Pick<Database, "insert" | "update">,
	files: FileBatch,
	input: {
		project: SociosProject;
		projectId: string;
		lookups: ProjectLookups;
		uploader: string;
		now: Date;
	},
): Promise<WrittenPlans> {
	const { project, projectId, lookups, uploader, now } = input;
	const fileIds = new Map<string, string>();
	const rows: (typeof plan.$inferInsert)[] = [];
	const ids = new Map<string, string>();

	for (const write of planWrites(project, now)) {
		const planFile = planFileOf(write.layout, write.discipline);
		const asset = planAsset(planFile);
		const fileKey = `${planFile.fileName}|${write.previous}`;
		const fileId =
			fileIds.get(fileKey) ?? files.add("plan", asset, uploader, write.at);
		fileIds.set(fileKey, fileId);
		const id = uuidV7(write.at.getTime());
		ids.set(
			planKey(write.layout, write.discipline, write.ref, write.previous),
			id,
		);
		rows.push({
			id,
			projectId,
			locationId: lookups.locationIdOf(write.ref),
			disciplineId: lookups.disciplineIdOf(DISCIPLINE_NAMES[write.discipline]),
			fileId,
			width: asset.width,
			height: asset.height,
			name: PLAN_NAMES[write.discipline],
			uploadedBy: uploader,
			uploadedAt: write.at,
			supersededAt: write.supersededAt,
		});
	}
	await files.flush();
	await db.insert(plan).values(rows);

	const locationIds = [...new Set(rows.map((row) => row.locationId))];
	const firstUploadAt = new Date(
		Math.min(...rows.map((row) => row.uploadedAt!.getTime())),
	);
	await db
		.update(location)
		.set({ contentAt: firstUploadAt })
		.where(inArray(location.id, locationIds));

	return {
		planIdOf: (key) => {
			const found = ids.get(key);
			if (!found) throw new Error(`The seed has no plan "${key}".`);
			return found;
		},
		locationIdsWithPlans: locationIds,
		count: rows.length,
		firstUploadAt,
	};
}
