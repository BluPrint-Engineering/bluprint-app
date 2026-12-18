import { contractor } from "../../../contractors/contractor.entity";
import { contractorDiscipline } from "../../../contractors/contractor-discipline.entity";
import { pinEvent } from "../../../pins/events/pin-event.entity";
import { pinNumber } from "../../../pins/pin-number.entity";
import { pinPhoto } from "../../../pins/pin-photo.entity";
import { pin } from "../../../pins/pin.entity";
import { uuidV7 } from "../../../profile/photo/uuid-v7";
import type { Database } from "../../database.module";
import { photoAsset, thumbnailAsset } from "./socios-assets";
import { contractorPool, type ContractorKey } from "./socios-contractors";
import { buildPins, type Author, type BuiltPin } from "./socios-pins";
import type { ProjectLookups } from "./socios-lookups";
import type { SociosProject } from "./socios-projects";
import type { FileBatch } from "./socios-write-files";
import { type WrittenPlans, planKey } from "./socios-write-plans";

export async function writeContractors(
	db: Pick<Database, "insert">,
	project: SociosProject,
	projectId: string,
	lookups: ProjectLookups,
	deactivatedBy: string,
	now: Date,
): Promise<Map<ContractorKey, string>> {
	const ids = new Map<ContractorKey, string>();
	for (const key of project.contractors) {
		const seed = contractorPool[key];
		const retired = "deactivated" in seed;
		const [inserted] = await db
			.insert(contractor)
			.values({
				projectId,
				name: seed.name,
				...(retired && {
					deactivatedBy,
					deactivatedAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
				}),
			})
			.returning({ id: contractor.id });
		ids.set(key, inserted!.id);
		await db.insert(contractorDiscipline).values(
			seed.disciplines.map((name) => ({
				contractorId: inserted!.id,
				disciplineId: lookups.disciplineIdOf(name),
				projectId,
			})),
		);
	}
	return ids;
}

export interface PinWriteInput {
	project: SociosProject;
	projectId: string;
	lookups: ProjectLookups;
	plans: WrittenPlans;
	contractorIds: Map<ContractorKey, string>;
	userId: (author: Author) => string;
	now: Date;
}

function pinRow(
	item: BuiltPin,
	id: string,
	locationId: string,
	number: number,
	input: PinWriteInput,
): typeof pin.$inferInsert {
	const { projectId, lookups, plans, contractorIds, userId } = input;
	return {
		id,
		projectId,
		planId: plans.planIdOf(
			planKey(
				item.slot.layout,
				item.slot.discipline,
				item.slot.at,
				item.slot.onPreviousRevision,
			),
		),
		locationId,
		disciplineId: lookups.disciplineIdOf(item.disciplineName),
		roomId: lookups.roomIdOf(locationId, item.room),
		contractorId: item.contractor ? contractorIds.get(item.contractor)! : null,
		number,
		x: item.x,
		y: item.y,
		title: item.title,
		description: item.description,
		status: item.status,
		createdBy: userId(item.createdBy),
		completedBy: item.completedBy ? userId(item.completedBy) : null,
		createdAt: item.createdAt,
		updatedAt: item.updatedAt,
		completedAt: item.completedAt,
	};
}

export async function writePins(
	db: Pick<Database, "insert">,
	files: FileBatch,
	input: PinWriteInput,
): Promise<{ lastEventAt: Date; count: number }> {
	const { project, projectId, lookups, userId, now } = input;
	const built = buildPins(project, now);
	const numbers = new Map<string, number>();
	const pinRows: (typeof pin.$inferInsert)[] = [];
	const photoRows: (typeof pinPhoto.$inferInsert)[] = [];
	const eventRows: (typeof pinEvent.$inferInsert)[] = [];

	for (const item of built) {
		const id = uuidV7(item.createdAt.getTime());
		const locationId = lookups.locationIdOf(item.slot.at);
		const number = (numbers.get(locationId) ?? 0) + 1;
		numbers.set(locationId, number);
		pinRows.push(pinRow(item, id, locationId, number, input));
		const uploader = userId(item.createdBy);
		item.photos.forEach((photo, position) => {
			photoRows.push({
				id: uuidV7(item.createdAt.getTime()),
				projectId,
				pinId: id,
				fileId: files.add(
					"pin_photo",
					photoAsset(photo),
					uploader,
					item.createdAt,
					true,
				),
				thumbnailId: files.add(
					"thumbnail",
					thumbnailAsset(photo),
					uploader,
					item.createdAt,
					true,
				),
				position,
			});
		});
		for (const event of item.events) {
			eventRows.push({
				projectId,
				pinId: id,
				type: event.type,
				authorId: userId(event.author),
				occurredAt: event.at,
				text: event.text ?? null,
			});
		}
	}

	await files.flush();
	await db.insert(pin).values(pinRows);
	if (photoRows.length > 0) await db.insert(pinPhoto).values(photoRows);
	if (eventRows.length > 0) await db.insert(pinEvent).values(eventRows);
	await db.insert(pinNumber).values(
		[...numbers].map(([locationId, lastNumber]) => ({
			projectId,
			locationId,
			lastNumber,
		})),
	);
	const lastEventAt = new Date(
		Math.max(...built.map((item) => item.updatedAt.getTime())),
	);
	return { lastEventAt, count: built.length };
}
