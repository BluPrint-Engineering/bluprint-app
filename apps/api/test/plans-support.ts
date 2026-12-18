import type {
	CreatePlan,
	FileContentType,
	FilePurpose,
	Plan,
} from "@bluprint/shared";
import { eq, inArray } from "drizzle-orm";
import {
	discipline,
	location,
	plan,
	project,
	storedFile,
} from "../src/db/schema";
import type { Person } from "./auth-support";
import {
	createProject,
	type FilesWorld,
	newFileId,
	uploadConfirmed,
} from "./files-support";
import { FIXTURES } from "./fixtures/files-fixtures";

export interface Site {
	projectId: string;
	tower: string;
	floor: string;
	unit901: string;
	unit902: string;
	salao: string;
	geral: string;
	hidraulica: string;
	eletrica: string;
}

export const plansPath = (projectId: string, rest = "") =>
	`/api/projects/${projectId}/plans${rest}`;

export const locationPlansPath = (projectId: string, locationId: string) =>
	`/api/projects/${projectId}/locations/${locationId}/plans`;

export async function createSite(world: FilesWorld): Promise<Site> {
	const projectId = await createProject(world);
	const at = (
		parentId: string | null,
		type: "tower" | "floor" | "unit" | "common_area",
		name: string,
		position: number,
	) => ({ projectId, parentId, type, name, position });

	const [tower] = await world.db
		.insert(location)
		.values(at(null, "tower", "Torre A", 0))
		.returning({ id: location.id });
	const [floor] = await world.db
		.insert(location)
		.values(at(tower!.id, "floor", "9º andar", 0))
		.returning({ id: location.id });
	const [unit901, unit902, salao] = await world.db
		.insert(location)
		.values([
			at(floor!.id, "unit", "901", 0),
			at(floor!.id, "unit", "902", 1),
			at(null, "common_area", "Salão de festas", 1),
		])
		.returning({ id: location.id });

	const disciplines = Object.fromEntries(
		(
			await world.db
				.select({ id: discipline.id, name: discipline.name })
				.from(discipline)
				.where(eq(discipline.projectId, projectId))
		).map(({ id, name }) => [name, id]),
	);

	return {
		projectId,
		tower: tower!.id,
		floor: floor!.id,
		unit901: unit901!.id,
		unit902: unit902!.id,
		salao: salao!.id,
		geral: disciplines["Geral"]!,
		hidraulica: disciplines["Hidráulica"]!,
		eletrica: disciplines["Elétrica"]!,
	};
}

export async function planFile(
	world: FilesWorld,
	projectId: string,
	fixture: { name: string } = FIXTURES.planPng,
	purpose: FilePurpose = "plan",
): Promise<string> {
	const contentType: FileContentType = fixture.name.endsWith(".png")
		? "image/png"
		: "image/jpeg";
	const stored = await uploadConfirmed(
		world,
		world.manager,
		projectId,
		fixture.name,
		purpose,
		contentType,
	);
	return stored.id;
}

export const save = (person: Person, projectId: string, body: CreatePlan) =>
	person.agent.post(plansPath(projectId)).send(body);

export const rename = (
	person: Person,
	projectId: string,
	planId: string,
	name: string,
) => person.agent.patch(plansPath(projectId, `/${planId}`)).send({ name });

export const removePlan = (person: Person, projectId: string, planId: string) =>
	person.agent.delete(plansPath(projectId, `/${planId}`));

export type PlanFields = Omit<Plan, "imageUrl">;

export function withoutLink(plan: Plan): PlanFields {
	const { imageUrl, ...fields } = plan;
	return fields;
}

export async function saved(
	person: Person,
	projectId: string,
	body: CreatePlan,
): Promise<PlanFields[]> {
	const res = await save(person, projectId, body);
	expect(res.status).toBe(201);
	return (res.body as { items: Plan[] }).items.map(withoutLink);
}

export async function plansAt(
	person: Person,
	projectId: string,
	locationId: string,
): Promise<PlanFields[]> {
	const res = await person.agent.get(locationPlansPath(projectId, locationId));
	expect(res.status).toBe(200);
	return (res.body as { items: Plan[] }).items.map(withoutLink);
}

export async function planRows(world: FilesWorld, projectId: string) {
	return world.db.select().from(plan).where(eq(plan.projectId, projectId));
}

export async function contentMarks(
	world: FilesWorld,
	locationIds: string[],
): Promise<Record<string, boolean>> {
	const rows = await world.db
		.select({ id: location.id, contentAt: location.contentAt })
		.from(location)
		.where(inArray(location.id, locationIds));
	return Object.fromEntries(
		rows.map(({ id, contentAt }) => [id, contentAt !== null]),
	);
}

export const LONG_AGO = new Date("2026-01-05T12:00:00.000Z");

export async function setActivityLongAgo(world: FilesWorld, projectId: string) {
	await world.db
		.update(project)
		.set({ lastActivityAt: LONG_AGO })
		.where(eq(project.id, projectId));
}

export async function lastActivity(
	world: FilesWorld,
	projectId: string,
): Promise<Date> {
	const [row] = await world.db
		.select({ at: project.lastActivityAt })
		.from(project)
		.where(eq(project.id, projectId));
	return row!.at;
}

export async function pendingPlanFile(
	world: FilesWorld,
	projectId: string,
): Promise<string> {
	const id = await newFileId(world);
	const res = await world.manager.agent
		.post(`/api/projects/${projectId}/files`)
		.send({ id, purpose: "plan", contentType: "image/png", size: 1000 });
	expect(res.status).toBe(201);
	const [row] = await world.db
		.select({ state: storedFile.state })
		.from(storedFile)
		.where(eq(storedFile.id, id));
	expect(row?.state).toBe("pending");
	return id;
}

interface FileState {
	record: boolean;
	stored: boolean;
}

export const FILE_KEPT: FileState = { record: true, stored: true };
export const FILE_GONE: FileState = { record: false, stored: false };

export async function watchFiles(world: FilesWorld, fileIds: string[]) {
	const watched = await world.db
		.select({ id: storedFile.id, storageKey: storedFile.storageKey })
		.from(storedFile)
		.where(inArray(storedFile.id, fileIds));
	expect(watched).toHaveLength(fileIds.length);

	return async (): Promise<Record<string, FileState>> => {
		const records = new Set(
			(
				await world.db
					.select({ id: storedFile.id })
					.from(storedFile)
					.where(inArray(storedFile.id, fileIds))
			).map(({ id }) => id),
		);
		const states = await Promise.all(
			watched.map(async ({ id, storageKey }): Promise<[string, FileState]> => [
				id,
				{
					record: records.has(id),
					stored: (await world.storage.getSize(storageKey)) !== null,
				},
			]),
		);
		return Object.fromEntries(states);
	};
}
