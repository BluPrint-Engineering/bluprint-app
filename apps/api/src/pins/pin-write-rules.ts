import {
	type CreatePin,
	DISCIPLINE_NOT_APPLIED,
	DISCIPLINE_NOT_FOUND,
	PIN_CONTRACTOR_INVALID,
	PIN_DISCIPLINE_MISMATCH,
	PIN_DISCIPLINE_REQUIRED,
	PIN_ROOM_INVALID,
	PIN_ROOM_REQUIRED,
} from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { LocationDisciplinesService } from "../disciplines/location-disciplines/location-disciplines.service";
import { StoredFilesService } from "../files/stored-files.service";
import { pinProblem } from "./pin-problems";
import {
	type PinPlan,
	PinReferencesRepository,
} from "./pin-references.repository";

@Injectable()
export class PinWriteRules {
	constructor(
		private readonly references: PinReferencesRepository,
		private readonly disciplines: LocationDisciplinesService,
		private readonly files: StoredFilesService,
	) {}

	async resolve(projectId: string, plan: PinPlan, input: CreatePin) {
		const disciplineId = await this.discipline(
			projectId,
			plan,
			input.disciplineId,
		);
		const roomId = input.roomId ?? null;
		const contractorId = input.contractorId ?? null;

		await this.checkRoom(plan, roomId);
		if (contractorId !== null) {
			await this.checkContractor(projectId, contractorId, disciplineId);
		}
		await this.files.requireReady(
			projectId,
			input.photos.map(({ fileId }) => fileId),
			"pin_photo",
		);
		await this.files.requireReady(
			projectId,
			input.photos.map(({ thumbnailId }) => thumbnailId),
			"thumbnail",
		);

		return { disciplineId, roomId, contractorId };
	}

	private async discipline(
		projectId: string,
		plan: PinPlan,
		requested: string | undefined,
	): Promise<string> {
		let id: string;
		if (plan.disciplineType === "general") {
			if (requested === undefined || requested === plan.disciplineId)
				throw pinProblem(PIN_DISCIPLINE_REQUIRED);
			id = requested;
		} else {
			if (requested !== undefined && requested !== plan.disciplineId)
				throw pinProblem(PIN_DISCIPLINE_MISMATCH);
			id = plan.disciplineId;
		}

		const catalog = await this.disciplines.resolve(projectId, {
			id: plan.locationId,
			type: plan.locationType,
		});
		const match = catalog.find((discipline) => discipline.id === id);
		if (!match) throw pinProblem(DISCIPLINE_NOT_FOUND);
		if (!match.applies) throw pinProblem(DISCIPLINE_NOT_APPLIED);

		return id;
	}

	async checkContractor(
		projectId: string,
		contractorId: string,
		disciplineId: string,
	): Promise<void> {
		if (
			!(await this.references.contractorServes(
				projectId,
				contractorId,
				disciplineId,
			))
		) {
			throw pinProblem(PIN_CONTRACTOR_INVALID);
		}
	}

	async checkRoom(
		location: Pick<PinPlan, "locationId" | "locationType">,
		roomId: string | null,
	): Promise<void> {
		if (roomId === null) {
			if (
				location.locationType !== "floor" &&
				(await this.references.roomExists(location.locationId))
			) {
				throw pinProblem(PIN_ROOM_REQUIRED);
			}
		} else if (
			location.locationType === "floor" ||
			!(await this.references.roomExists(location.locationId, roomId))
		) {
			throw pinProblem(PIN_ROOM_INVALID);
		}
	}
}
