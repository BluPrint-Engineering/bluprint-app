import {
	type Pin,
	PIN_NOT_FOUND,
	type PinStatus,
	type UpdatePin,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { StoredFilesService } from "../../files/stored-files.service";
import { ProjectsService } from "../../projects/projects.service";
import { UnitsService } from "../../units/units.service";
import { lineForStatus, linesForEdit } from "../events/pin-change-lines";
import { PinEventsRepository } from "../events/pin-events.repository";
import { pinProblem } from "../pin-problems";
import { PinWriteRules } from "../pin-write-rules";
import { PinsRepository } from "../pins.repository";
import { PinsService } from "../pins.service";
import { PinChangesRepository } from "./pin-changes.repository";

@Injectable()
export class PinChangesService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly units: UnitsService,
		private readonly rules: PinWriteRules,
		private readonly pins: PinsService,
		private readonly pinRows: PinsRepository,
		private readonly changes: PinChangesRepository,
		private readonly events: PinEventsRepository,
		private readonly files: StoredFilesService,
	) {}

	@Transactional()
	async update(
		userId: string,
		projectId: string,
		pinId: string,
		{ title, description, roomId, contractorId }: UpdatePin,
	): Promise<Pin> {
		const { found } = await this.beginWrite(userId, projectId, pinId);

		if (roomId !== undefined && roomId !== found.roomId) {
			await this.rules.checkRoom(found, roomId);
		}
		if (contractorId && contractorId !== found.contractorId) {
			await this.rules.checkContractor(
				projectId,
				contractorId,
				found.disciplineId,
			);
		}

		const at = await this.pinRows.writeTime();
		const patch = {
			title,
			description: description === undefined ? undefined : description || null,
			roomId,
			contractorId,
		};
		await this.changes.update(projectId, pinId, patch, at);
		await this.events.insertLines(
			projectId,
			pinId,
			linesForEdit(found, patch),
			userId,
			at,
		);
		await this.projects.touchActivity(projectId, at);

		return this.pins.readInProject(projectId, pinId);
	}

	@Transactional()
	async setStatus(
		userId: string,
		projectId: string,
		pinId: string,
		status: PinStatus,
	): Promise<Pin> {
		const { found } = await this.beginWrite(userId, projectId, pinId);

		const line = lineForStatus(found.status, status);
		if (line) {
			const at = await this.pinRows.writeTime();
			await this.changes.setStatus(projectId, pinId, status, userId, at);
			await this.events.insertLines(projectId, pinId, [line], userId, at);
			await this.projects.touchActivity(projectId, at);
		}

		return this.pins.readInProject(projectId, pinId);
	}

	async remove(
		userId: string,
		projectId: string,
		pinId: string,
	): Promise<void> {
		const fileIds = await this.deleteRows(userId, projectId, pinId);
		await this.files.remove(projectId, fileIds);
	}

	@Transactional()
	private async deleteRows(
		userId: string,
		projectId: string,
		pinId: string,
	): Promise<string[]> {
		const { role, found } = await this.beginWrite(userId, projectId, pinId);
		if (role === "assistant" && found.createdBy !== userId) {
			throw new ForbiddenException();
		}

		const fileIds = await this.changes.delete(projectId, pinId);
		const kept = await this.changes.referencedFiles(projectId, fileIds);
		await this.projects.touchActivity(
			projectId,
			await this.pinRows.writeTime(),
		);

		return fileIds.filter((id) => !kept.has(id));
	}

	private async beginWrite(userId: string, projectId: string, pinId: string) {
		const { role } = await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);

		const found = await this.changes.find(projectId, pinId);
		if (!found) throw pinProblem(PIN_NOT_FOUND);

		return { role, found };
	}
}
