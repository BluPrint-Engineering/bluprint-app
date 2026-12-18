import type {
	CreatePlan,
	Plan,
	PlanList,
	RenamePlan,
	SavedPlans,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { LocationDisciplinesService } from "../disciplines/location-disciplines/location-disciplines.service";
import { StoredFilesService } from "../files/stored-files.service";
import { PinCountsRepository } from "../pins/counts/pin-counts.repository";
import { ProjectsService } from "../projects/projects.service";
import { UnitsService } from "../units/units.service";
import {
	disciplineNotApplied,
	disciplineNotFound,
	disciplineWithoutPlan,
	locationNotFound,
	planLocationInvalid,
	planNotFound,
} from "./plan-problems";
import {
	type PlanDiscipline,
	type PlanLocation,
	type PlanRow,
	PlansRepository,
} from "./plans.repository";

function toPlan(row: PlanRow, pendingPins: number): Plan {
	return {
		id: row.id,
		locationId: row.locationId,
		disciplineId: row.disciplineId,
		fileId: row.fileId,
		width: row.width,
		height: row.height,
		name: row.name,
		uploadedBy: row.uploadedBy,
		uploadedAt: row.uploadedAt.toISOString(),
		supersededAt: row.supersededAt?.toISOString() ?? null,
		pendingPins,
	};
}

@Injectable()
export class PlansService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly units: UnitsService,
		private readonly files: StoredFilesService,
		private readonly locationDisciplines: LocationDisciplinesService,
		private readonly plans: PlansRepository,
		private readonly counts: PinCountsRepository,
	) {}

	@Transactional()
	async create(
		userId: string,
		projectId: string,
		{ fileId, name, disciplineId, locationIds }: CreatePlan,
	): Promise<SavedPlans> {
		await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);

		const { width, height } = (
			await this.files.requireReady(projectId, [fileId], "plan")
		)[0]!;
		const target = await this.requireDisciplineWithPlan(
			projectId,
			disciplineId,
		);
		const locations = await this.requirePlanLocations(projectId, locationIds);
		await this.assertApplies(projectId, target, locations);

		const current = await this.plans.listCurrent(
			projectId,
			disciplineId,
			locationIds,
		);
		const kept = current.filter((row) => row.fileId === fileId);
		const keptAt = new Set(kept.map(({ locationId }) => locationId));
		const fresh = locationIds.filter((id) => !keptAt.has(id));

		const writtenAt = await this.plans.writeTime();
		await this.plans.supersede(projectId, disciplineId, fresh, writtenAt);
		const saved = await this.plans.insert(
			fresh.map((locationId) => ({
				projectId,
				locationId,
				disciplineId,
				fileId,
				width,
				height,
				name,
				uploadedBy: userId,
				uploadedAt: writtenAt,
			})),
		);
		if (fresh.length > 0) {
			await this.units.markContent(projectId, fresh);
			await this.projects.touchActivity(projectId, writtenAt);
		}

		const byLocation = new Map(
			[...kept, ...saved].map((row) => [row.locationId, row]),
		);
		const rows = locationIds.map((id) => byLocation.get(id)!);
		const pending = await this.pendingOf(projectId, rows);
		return {
			items: rows.map((row) => toPlan(row, pending.get(row.id) ?? 0)),
		};
	}

	async list(
		userId: string,
		projectId: string,
		locationId: string,
	): Promise<PlanList> {
		await this.projects.findVisible(userId, projectId);
		const [found] = await this.plans.findLocations(projectId, [locationId]);
		if (!found) throw locationNotFound();

		const rows = await this.plans.listAt(projectId, locationId);
		const pending = await this.pendingOf(projectId, rows);
		return {
			items: await Promise.all(
				rows.map(async (row) => ({
					...toPlan(row, pending.get(row.id) ?? 0),
					imageUrl: await this.files.readUrl(row.storageKey),
				})),
			),
		};
	}

	@Transactional()
	async rename(
		userId: string,
		projectId: string,
		planId: string,
		{ name }: RenamePlan,
	): Promise<Plan> {
		await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);

		const renamed = await this.plans.rename(projectId, planId, name);
		if (!renamed) throw planNotFound();

		const pending = await this.pendingOf(projectId, [renamed]);
		return toPlan(renamed, pending.get(renamed.id) ?? 0);
	}

	private pendingOf(projectId: string, rows: readonly PlanRow[]) {
		return this.counts.byPlan(
			projectId,
			rows.map(({ id }) => id),
		);
	}

	async remove(
		userId: string,
		projectId: string,
		planId: string,
	): Promise<void> {
		const unusedFiles = await this.deleteWithPins(userId, projectId, planId);
		await this.files.remove(projectId, unusedFiles);
	}

	@Transactional()
	private async deleteWithPins(
		userId: string,
		projectId: string,
		planId: string,
	): Promise<string[]> {
		const { role } = await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);

		const found = await this.plans.find(projectId, planId);
		if (!found) throw planNotFound();
		if (role === "assistant" && (await this.plans.hasPins(projectId, planId)))
			throw new ForbiddenException();

		const photoFiles = await this.plans.deleteWithPins(projectId, planId);
		if (found.supersededAt === null)
			await this.plans.promoteNewestRevision(found);
		await this.projects.touchActivity(projectId, await this.plans.writeTime());

		return this.plans.unusedFiles(projectId, [found.fileId, ...photoFiles]);
	}

	private async requireDisciplineWithPlan(
		projectId: string,
		disciplineId: string,
	): Promise<PlanDiscipline> {
		const found = await this.plans.findDiscipline(projectId, disciplineId);
		if (!found) throw disciplineNotFound();
		if (!found.hasOwnPlan) throw disciplineWithoutPlan();

		return found;
	}

	private async requirePlanLocations(
		projectId: string,
		locationIds: readonly string[],
	): Promise<PlanLocation[]> {
		const found = new Map(
			(await this.plans.findLocations(projectId, locationIds)).map((row) => [
				row.id,
				row,
			]),
		);
		const valid: PlanLocation[] = [];
		const invalid: string[] = [];
		for (const id of locationIds) {
			const row = found.get(id);
			if (row && row.type !== "tower") valid.push(row);
			else invalid.push(id);
		}
		if (invalid.length > 0) throw planLocationInvalid(invalid);

		return valid;
	}

	private async assertApplies(
		projectId: string,
		target: PlanDiscipline,
		locations: PlanLocation[],
	): Promise<void> {
		if (target.type === "general") return;

		const applies = await this.locationDisciplines.whereEachApplies(
			projectId,
			locations,
		);
		const appliesAt = new Set(
			applies.find(({ id }) => id === target.id)?.locationIds,
		);
		const off = locations
			.filter(({ id }) => !appliesAt.has(id))
			.map(({ id }) => id);
		if (off.length > 0) throw disciplineNotApplied(off);
	}
}
