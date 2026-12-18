import {
	type Contractor,
	type CreatePin,
	type MovePin,
	pinSchema,
	type UpdatePin,
} from "@bluprint/shared";
import type { Person } from "./auth-support";
import { type FilesWorld, newFileId, uploadConfirmed } from "./files-support";
import { FIXTURES } from "./fixtures/files-fixtures";
import {
	createSite,
	type PlanFields,
	planFile,
	saved,
	type Site,
} from "./plans-support";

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
export const editPin = (
	person: Person,
	projectId: string,
	id: string,
	body: UpdatePin | Record<string, unknown>,
) => person.agent.patch(pinPath(projectId, id)).send(body);
export const completePin = (person: Person, projectId: string, id: string) =>
	person.agent.post(`${pinPath(projectId, id)}/complete`);
export const reopenPin = (person: Person, projectId: string, id: string) =>
	person.agent.post(`${pinPath(projectId, id)}/reopen`);
export const deletePin = (person: Person, projectId: string, id: string) =>
	person.agent.delete(pinPath(projectId, id));

export async function savePinPlan(
	world: FilesWorld,
	site: Site,
	locationId: string,
	disciplineId: string,
	name = "Planta R00",
): Promise<PlanFields> {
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

export async function createdPin(world: FilesWorld, person = world.manager) {
	const setup = await pinSite(world);
	const post = await createPin(person, setup.site.projectId, setup.input);
	expect(post.status).toBe(201);
	return { ...setup, created: pinSchema.parse(post.body) };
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

export async function createContractor(
	world: FilesWorld,
	projectId: string,
	disciplineId: string,
	name = "Moinhos Instalações",
): Promise<string> {
	const path = `/api/projects/${projectId}/contractors`;
	const created = await world.manager.agent.post(path).send({ name });
	expect(created.status).toBe(201);
	const id = (created.body as Contractor).id;
	const updated = await world.manager.agent
		.patch(`${path}/${id}`)
		.send({ name, disciplineIds: [disciplineId] });
	expect(updated.status).toBe(200);
	return id;
}

export async function deactivateContractor(
	world: FilesWorld,
	projectId: string,
	contractorId: string,
): Promise<void> {
	const res = await world.manager.agent.post(
		`/api/projects/${projectId}/contractors/${contractorId}/deactivate`,
	);
	expect(res.status).toBe(200);
}

export async function addKitchen(
	world: FilesWorld,
	projectId: string,
	locationId: string,
	name = "Cozinha",
): Promise<string> {
	const id = await newFileId(world);
	const post = await world.manager.agent
		.post(`/api/projects/${projectId}/locations/${locationId}/rooms`)
		.send({ id, name });
	expect(post.status).toBe(201);
	return id;
}
