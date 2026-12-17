import type { CreatePin, MovePin, Plan } from "@bluprint/shared";
import type { Person } from "./auth-support";
import { type FilesWorld, newFileId, uploadConfirmed } from "./files-support";
import { FIXTURES } from "./fixtures/files-fixtures";
import { createSite, planFile, saved, type Site } from "./plans-support";

export const pinsPath = (projectId: string) =>
	`/api/projects/${projectId}/pins`;
export const pinPath = (projectId: string, id: string) =>
	`${pinsPath(projectId)}/${id}`;
export const planPinsPath = (projectId: string, planId: string) =>
	`/api/projects/${projectId}/plans/${planId}/pins`;
export const createPin = (
	person: Person,
	projectId: string,
	input: CreatePin,
) => person.agent.post(pinsPath(projectId)).send(input);
export const movePin = (
	person: Person,
	projectId: string,
	pinId: string,
	input: MovePin,
) => person.agent.post(`${pinPath(projectId, pinId)}/move`).send(input);

export async function savePinPlan(
	world: FilesWorld,
	site: Site,
	locationId: string,
	disciplineId: string,
	name = "Planta R00",
): Promise<Plan> {
	const [plan] = await saved(world.manager, site.projectId, {
		fileId: await planFile(world, site.projectId),
		name,
		locationIds: [locationId],
		disciplineId,
	});
	return plan!;
}

export async function pinSite(world: FilesWorld) {
	const site = await createSite(world);
	const plan = await savePinPlan(world, site, site.unit901, site.geral);
	return {
		site,
		plan,
		input: await pinInput(world, site.projectId, plan.id, site.hidraulica),
	};
}

export async function pinInput(
	world: FilesWorld,
	projectId: string,
	planId: string,
	disciplineId?: string,
): Promise<CreatePin> {
	return {
		id: await newFileId(world),
		planId,
		disciplineId,
		title: "  Vazamento no rodapé  ",
		description: "Umidade junto à saída de água.",
		x: 0.372861,
		y: 0.62,
		photos: [await pinPhotoInput(world, projectId)],
	};
}

export async function pinPhotoInput(
	world: FilesWorld,
	projectId: string,
): Promise<CreatePin["photos"][number]> {
	const id = await newFileId(world);
	const file = await uploadConfirmed(
		world,
		world.manager,
		projectId,
		FIXTURES.cameraJpegTurned.name,
		"pin_photo",
		"image/jpeg",
	);
	const thumbnail = await uploadConfirmed(
		world,
		world.manager,
		projectId,
		FIXTURES.pinPhotoJpeg.name,
		"thumbnail",
		"image/jpeg",
	);
	return { id, fileId: file.id, thumbnailId: thumbnail.id };
}
