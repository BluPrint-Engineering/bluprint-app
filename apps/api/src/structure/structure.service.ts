import {
	type CreateStructure,
	type CreateStructureResult,
	LOCATION_NAME_TAKEN,
	LOCATION_NOT_FOUND,
	type LocationDetail,
	type LocationRef,
	type MoveLocation,
	type NewLocation,
	type RemoveLocationResult,
	type RenameLocation,
	type Structure,
	type SubtreeDisciplines,
	type SubtreeRooms,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { DisciplinesService } from "../disciplines/disciplines.service";
import { LocationDisciplinesService } from "../disciplines/location-disciplines.service";
import { ProblemException } from "../common/problems/problem.exception";
import { ProjectsService } from "../projects/projects.service";
import { UnitsService } from "../units/units.service";
import { LocationContent } from "./location-content";
import { nameKey } from "./location-names";
import type { LocationRow, PlacedLocation } from "./location-row";
import { planInsertion, planMove } from "./sibling-order";
import { planCreation } from "./plan-creation";
import { namingRefusedDiscipline } from "./refused-discipline";
import { buildStructure } from "./structure-tree";
import { StructureRepository } from "./structure.repository";
import { TypologiesRepository } from "./typologies/typologies.repository";

const toRef = ({ id, type, name }: LocationRow) => ({ id, type, name });

const locationNotFound = () =>
	new ProblemException({
		status: 404,
		code: LOCATION_NOT_FOUND,
		detail: "The location does not exist in this project.",
	});

@Injectable()
export class StructureService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly units: UnitsService,
		private readonly locations: StructureRepository,
		private readonly typologies: TypologiesRepository,
		private readonly content: LocationContent,
		private readonly disciplines: DisciplinesService,
		private readonly locationDisciplines: LocationDisciplinesService,
	) {}

	@Transactional()
	async create(
		userId: string,
		projectId: string,
		request: CreateStructure,
	): Promise<CreateStructureResult> {
		await this.projects.beginStructureWrite(userId, projectId);

		const { typologies, locations } = request;
		const inProject = await this.locations.listForNaming(projectId);
		const storedTypologies = await this.typologies.list(projectId);
		const locationIdsElsewhere = await this.locations.findIdsInOtherProjects(
			projectId,
			locations.map(({ id }) => id),
		);
		const typesElsewhere = await this.typologies.findIdsInOtherProjects(
			projectId,
			typologies.map(({ id }) => id),
		);
		const storedRooms = await this.typologies.findRoomIds(
			typologies.flatMap(({ rooms }) => rooms.map(({ id }) => id)),
		);
		const typeRooms = await this.typologies.listRooms(projectId);
		const roomIdsInUse = await this.locations.findRoomIds(
			locations.flatMap(({ rooms }) => rooms?.map(({ id }) => id) ?? []),
		);
		const { freshTypologies, fresh, newUsed, counts } = planCreation(request, {
			locations: inProject,
			typologies: storedTypologies,
			locationIdsElsewhere,
			typologyIdsInUse: { typesElsewhere, storedRooms },
			typeRooms,
			roomIdsInUse,
		});

		await this.units.assertAvailable(projectId, newUsed);
		for (const discipline of request.disciplines) {
			await this.disciplines
				.addExtra(projectId, discipline)
				.catch((error: unknown) => {
					throw namingRefusedDiscipline(error, discipline.id);
				});
		}
		await this.typologies.insertAll(projectId, freshTypologies);
		await this.locations.insertAll(
			projectId,
			await this.placeAmongSiblings(projectId, inProject, fresh),
		);
		await this.typologies.giveLocationsTheirRooms(
			fresh.flatMap(({ id, typologyId, rooms }) =>
				typologyId === undefined || rooms !== undefined
					? []
					: [{ id, typologyId }],
			),
		);
		await this.locations.insertRooms(
			fresh.flatMap(({ id: locationId, rooms }) =>
				(rooms ?? []).map((entry, position) => ({
					id: entry.id,
					locationId,
					name: entry.name,
					position,
					typologyRoomId: entry.typologyRoomId ?? null,
					renamed: entry.renamed ?? false,
				})),
			),
		);
		await this.locations.insertDroppedRooms(
			fresh.flatMap(({ id: locationId, droppedRooms }) =>
				(droppedRooms ?? []).map((typologyRoomId) => ({
					locationId,
					typologyRoomId,
				})),
			),
		);
		await this.locationDisciplines.giveNewLocationsTheirExceptions(
			projectId,
			fresh,
		);

		return { counts };
	}

	private async placeAmongSiblings(
		projectId: string,
		inProject: LocationRow[],
		fresh: NewLocation[],
	): Promise<PlacedLocation[]> {
		const storedIds = new Set(inProject.map(({ id }) => id));
		const freshByParent = new Map<string | null, NewLocation[]>();
		for (const entry of fresh) {
			const children = freshByParent.get(entry.parentId);
			if (children) children.push(entry);
			else freshByParent.set(entry.parentId, [entry]);
		}

		const placedById = new Map<string, PlacedLocation>();
		for (const [parentId, children] of freshByParent) {
			const siblings =
				parentId === null || storedIds.has(parentId)
					? await this.locations.listSiblings(projectId, parentId)
					: [];
			const { shifted, placed } = planInsertion(siblings, children);
			for (const { id, position } of shifted) {
				await this.locations.setPosition(id, position);
			}
			for (const entry of placed) placedById.set(entry.id, entry);
		}

		return fresh.flatMap(({ id }) => {
			const entry = placedById.get(id);
			return entry ? [entry] : [];
		});
	}

	@Transactional()
	async move(
		userId: string,
		projectId: string,
		locationId: string,
		{ direction }: MoveLocation,
	): Promise<LocationRef> {
		await this.projects.beginStructureWrite(userId, projectId);
		await this.units.lockEditable(projectId);

		const found = await this.locations.find(projectId, locationId);
		if (!found) throw locationNotFound();

		const siblings = await this.locations.listSiblings(
			projectId,
			found.parentId,
		);
		for (const { id, position } of planMove(siblings, found.id, direction)) {
			await this.locations.setPosition(id, position);
		}

		return toRef(found);
	}

	@Transactional()
	async remove(
		userId: string,
		projectId: string,
		locationId: string,
	): Promise<RemoveLocationResult> {
		await this.projects.beginStructureWrite(userId, projectId);
		await this.units.lockEditable(projectId);

		const found = await this.locations.find(projectId, locationId);
		if (!found) throw locationNotFound();

		const subtree = await this.locations.listSubtree(projectId, found.id);
		const subtreeIds = subtree.map(({ id }) => id);
		if (await this.content.hasContent(subtreeIds)) {
			// TODO(#7): archive a subtree with content instead of failing here
			throw new Error("A location with content is archived, not deleted.");
		}
		await this.locations.delete(found.id);

		const count = (type: LocationRow["type"]) =>
			subtree.filter((row) => row.type === type).length;

		return {
			outcome: "deleted",
			removed: {
				floors: count("floor"),
				units: count("unit"),
				commonAreas: count("common_area"),
			},
		};
	}

	@Transactional()
	async rename(
		userId: string,
		projectId: string,
		locationId: string,
		{ name }: RenameLocation,
	): Promise<LocationRef> {
		await this.projects.beginStructureWrite(userId, projectId);
		await this.units.lockEditable(projectId);

		const found = await this.locations.find(projectId, locationId);
		if (!found) throw locationNotFound();

		const inProject = await this.locations.listForNaming(projectId);
		const known = new Map(inProject.map((row) => [row.id, row]));
		const wanted = nameKey(found, name, known);
		const clashes = inProject.some(
			(row) => row.id !== found.id && nameKey(row, row.name, known) === wanted,
		);
		if (clashes) {
			throw new ProblemException({
				status: 409,
				code: LOCATION_NAME_TAKEN,
				detail: "The name is already in use where the location sits.",
				names: [name],
			});
		}

		await this.locations.rename(found.id, name);

		return toRef({ ...found, name });
	}

	async readStructure(userId: string, projectId: string): Promise<Structure> {
		await this.projects.findVisible(userId, projectId);

		const [rows, changes] = await Promise.all([
			this.locations.listByProject(projectId),
			this.locations.countLocationChanges(projectId),
		]);

		return buildStructure(rows, changes);
	}

	async readSubtreeRooms(
		userId: string,
		projectId: string,
		locationId: string,
	): Promise<SubtreeRooms> {
		await this.projects.findVisible(userId, projectId);

		const subtree = await this.locations.listSubtree(projectId, locationId);
		if (subtree.length === 0) throw locationNotFound();

		const ids = subtree.map(({ id }) => id);
		const [rooms, droppedRooms, exceptions] = await Promise.all([
			this.locations.roomsByLocation(ids),
			this.locations.droppedRoomsByLocation(ids),
			this.locationDisciplines.exceptionsByLocation(ids),
		]);
		return {
			locations: ids.map((id) => ({
				id,
				rooms: rooms.get(id) ?? [],
				droppedRooms: droppedRooms.get(id) ?? [],
				disciplines: exceptions.get(id) ?? [],
			})),
		};
	}

	async readSubtreeDisciplines(
		userId: string,
		projectId: string,
		locationId: string,
	): Promise<SubtreeDisciplines> {
		await this.projects.findVisible(userId, projectId);

		const subtree = await this.locations.listSubtree(projectId, locationId);
		if (subtree.length === 0) throw locationNotFound();

		const reached = subtree.filter(
			({ type }) => type === "unit" || type === "common_area",
		);
		return {
			disciplines: await this.locationDisciplines.whereEachApplies(
				projectId,
				reached,
			),
		};
	}

	async readLocation(
		userId: string,
		projectId: string,
		locationId: string,
	): Promise<LocationDetail> {
		await this.projects.findVisible(userId, projectId);

		const found = await this.locations.find(projectId, locationId);
		if (!found) throw locationNotFound();

		const holdsRooms = found.type === "unit" || found.type === "common_area";
		const [ancestors, children, rooms, droppedRooms, changes, disciplines] =
			await Promise.all([
				found.parentId
					? this.locations.listAncestorsFromTop(projectId, found.parentId)
					: [],
				this.locations.listChildren(found.id),
				holdsRooms ? this.locations.listRooms(found.id) : [],
				found.typology ? this.locations.listDroppedRooms(found.id) : [],
				found.typology
					? this.locations.countLocationChanges(projectId, found.id)
					: new Map<string, number>(),
				this.locationDisciplines.resolve(projectId, found),
			]);

		return {
			...toRef(found),
			position: found.position,
			ancestors: ancestors.map(toRef),
			children: children.map(toRef),
			typology: found.typology,
			changes: changes.get(found.id) ?? 0,
			rooms,
			droppedRooms,
			disciplines,
		};
	}
}
