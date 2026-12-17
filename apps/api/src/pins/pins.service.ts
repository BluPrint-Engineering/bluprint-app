import {
	type CreatePin,
	type MovePin,
	type Pin,
	PIN_ID_TAKEN,
	PIN_MOVE_INVALID,
	PIN_NOT_FOUND,
	PIN_PHOTO_ID_TAKEN,
	PIN_PLAN_SUPERSEDED,
	type PinList,
	type PinListQuery,
	PLAN_NOT_FOUND,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { ProjectsService } from "../projects/projects.service";
import { StoredFilesService } from "../files/stored-files.service";
import { UnitsService } from "../units/units.service";
import { PinEventsRepository } from "./events/pin-events.repository";
import { destinationFits } from "./pin-move";
import { pinProblem } from "./pin-problems";
import { PinReferencesRepository } from "./pin-references.repository";
import { PinWriteRules } from "./pin-write-rules";
import { type PinRow, PinsRepository } from "./pins.repository";

@Injectable()
export class PinsService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly units: UnitsService,
		private readonly references: PinReferencesRepository,
		private readonly rules: PinWriteRules,
		private readonly pins: PinsRepository,
		private readonly events: PinEventsRepository,
		private readonly files: StoredFilesService,
	) {}

	@Transactional()
	async create(
		userId: string,
		projectId: string,
		input: CreatePin,
	): Promise<Pin> {
		await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);

		const { id, planId, x, y, title, description, photos } = input;
		const ownedBy = await this.pins.ownerOf(id);
		if (ownedBy === projectId) return this.readInProject(projectId, id);
		if (ownedBy !== undefined) throw pinProblem(PIN_ID_TAKEN);

		const plan = await this.references.findPlan(projectId, planId);
		if (!plan) throw pinProblem(PLAN_NOT_FOUND);
		if (plan.supersededAt !== null) throw pinProblem(PIN_PLAN_SUPERSEDED);

		const { locationId } = plan;
		const links = await this.rules.resolve(projectId, plan, input);
		const at = await this.pins.writeTime();
		const row = await this.pins.insert({
			id,
			projectId,
			planId,
			locationId,
			...links,
			number: await this.pins.nextNumber(projectId, locationId),
			title,
			description: description || null,
			x,
			y,
			createdBy: userId,
			createdAt: at,
			updatedAt: at,
		});
		if (!row) throw pinProblem(PIN_ID_TAKEN);

		const photoRows = photos.map((photo, position) => ({ ...photo, position }));
		if (
			!(await this.pins.insertPhotos(
				photoRows.map((photo) => ({ ...photo, projectId, pinId: id })),
			))
		) {
			throw pinProblem(PIN_PHOTO_ID_TAKEN);
		}
		await this.files.markUsedByPin(
			projectId,
			photos.flatMap(({ fileId, thumbnailId }) => [fileId, thumbnailId]),
		);
		await this.units.markContent(projectId, [locationId]);
		await this.projects.touchActivity(projectId, at);

		return toPin(row, photoRows);
	}

	@Transactional()
	async move(
		userId: string,
		projectId: string,
		pinId: string,
		input: MovePin,
	): Promise<Pin> {
		await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);

		const current = await this.pins.find(projectId, pinId);
		if (!current) throw pinProblem(PIN_NOT_FOUND);
		const destination = await this.references.findPlan(projectId, input.planId);
		if (!destination) throw pinProblem(PLAN_NOT_FOUND);
		if (!destinationFits(current, destination))
			throw pinProblem(PIN_MOVE_INVALID);
		const point = await this.pins.coordinateScale(input.x, input.y);
		if (samePlace(current, input.planId, point))
			return toPin(current, await this.pins.photosOf(projectId, pinId));

		const at = await this.pins.writeTime();
		const row = await this.pins.place(projectId, pinId, {
			planId: input.planId,
			...point,
			updatedAt: at,
		});
		if (!row) throw pinProblem(PIN_NOT_FOUND);
		await this.events.insertLines(projectId, pinId, ["moved"], userId, at);
		await this.projects.touchActivity(projectId, at);
		return toPin(row, await this.pins.photosOf(projectId, pinId));
	}

	async list(
		userId: string,
		projectId: string,
		planId: string,
		query: PinListQuery,
	): Promise<PinList> {
		await this.projects.findVisible(userId, projectId);
		if (!(await this.references.findPlan(projectId, planId)))
			throw pinProblem(PLAN_NOT_FOUND);
		return { items: await this.pins.list(projectId, planId, query) };
	}

	async read(userId: string, projectId: string, pinId: string): Promise<Pin> {
		await this.projects.findVisible(userId, projectId);
		return this.readInProject(projectId, pinId);
	}

	async readInProject(projectId: string, pinId: string): Promise<Pin> {
		const row = await this.pins.find(projectId, pinId);
		if (!row) throw pinProblem(PIN_NOT_FOUND);
		return toPin(row, await this.pins.photosOf(projectId, pinId));
	}
}

function samePlace(
	current: { planId: string; x: number; y: number },
	planId: string,
	point: { x: number; y: number },
): boolean {
	return (
		current.planId === planId && current.x === point.x && current.y === point.y
	);
}

function toPin(
	{ createdAt, updatedAt, completedAt, ...fields }: PinRow,
	photos: Pin["photos"],
): Pin {
	return {
		...fields,
		createdAt: createdAt.toISOString(),
		updatedAt: updatedAt.toISOString(),
		completedAt: completedAt?.toISOString() ?? null,
		photos,
	};
}
