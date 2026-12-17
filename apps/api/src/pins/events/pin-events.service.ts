import {
	type PinEvent,
	type PinEventList,
	PIN_NOT_FOUND,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { ProjectsService } from "../../projects/projects.service";
import { UnitsService } from "../../units/units.service";
import { pinProblem } from "../pin-problems";
import { PinsRepository } from "../pins.repository";
import { PinEventsRepository } from "./pin-events.repository";

@Injectable()
export class PinEventsService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly units: UnitsService,
		private readonly pins: PinsRepository,
		private readonly events: PinEventsRepository,
	) {}

	@Transactional()
	async comment(
		userId: string,
		projectId: string,
		pinId: string,
		text: string,
	): Promise<PinEvent> {
		await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);
		if (!(await this.pins.find(projectId, pinId))) {
			throw pinProblem(PIN_NOT_FOUND);
		}

		const at = await this.pins.writeTime();
		const id = await this.events.insertComment({
			projectId,
			pinId,
			authorId: userId,
			occurredAt: at,
			text,
		});
		if (!id) throw pinProblem(PIN_NOT_FOUND);
		await this.projects.touchActivity(projectId, at);

		const created = await this.events.read(projectId, pinId, id);
		if (!created) throw pinProblem(PIN_NOT_FOUND);
		return created;
	}

	async list(
		userId: string,
		projectId: string,
		pinId: string,
	): Promise<PinEventList> {
		await this.projects.findVisible(userId, projectId);
		if (!(await this.pins.find(projectId, pinId))) {
			throw pinProblem(PIN_NOT_FOUND);
		}
		return { items: await this.events.list(projectId, pinId) };
	}
}
