import { LOCATION_ID_TAKEN } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { DatabaseAdapter } from "../db/database.module";
import {
	app,
	balanceOf,
	create,
	entry,
	manager,
	newProject,
	ninthFloor,
	problemOf,
	remove,
	useRemoveLocationWorld,
} from "../../test/remove-location-support";
import { UnitsService } from "./units.service";

useRemoveLocationWorld();

describe("a unit or common area that received content stays used for good", () => {
	const markContent = (projectId: string, locationId: string) =>
		app
			.get<TransactionHost<DatabaseAdapter>>(TransactionHost)
			.withTransaction(() =>
				app.get(UnitsService).markContent(projectId, [locationId]),
			);

	it("keeps the place of a marked unit when it is removed, and gives back an unmarked one", async () => {
		const projectId = await newProject(10);
		const { units } = await ninthFloor(projectId);
		await markContent(projectId, units[0]!.id);

		expect((await remove(manager, projectId, units[0]!.id)).status).toBe(200);
		expect(await balanceOf(projectId)).toEqual({
			reserved: 10,
			used: 4,
			remaining: 6,
		});

		expect((await remove(manager, projectId, units[1]!.id)).status).toBe(200);
		expect(await balanceOf(projectId)).toEqual({
			reserved: 10,
			used: 3,
			remaining: 7,
		});
	});

	it("marks the units and common areas under a floor at that moment, not the ones made later", async () => {
		const projectId = await newProject(10);
		const { floor } = await ninthFloor(projectId, ["901", "902"]);
		const hall = entry(floor.id, "common_area", "Hall", 5);
		expect((await create(manager, projectId, [hall])).status).toBe(201);
		await markContent(projectId, floor.id);
		const later = entry(floor.id, "unit", "903", 6);
		expect((await create(manager, projectId, [later])).status).toBe(201);

		expect((await remove(manager, projectId, floor.id)).status).toBe(200);
		expect(await balanceOf(projectId)).toEqual({
			reserved: 10,
			used: 3,
			remaining: 7,
		});
	});

	it("takes the place back when the removal of a marked unit is undone, and keeps it spent after a second removal", async () => {
		const projectId = await newProject(4);
		const { units } = await ninthFloor(projectId);
		await markContent(projectId, units[0]!.id);
		await remove(manager, projectId, units[0]!.id);
		expect(await balanceOf(projectId)).toMatchObject({ used: 4, remaining: 0 });

		const undone = await create(manager, projectId, [units[0]!]);

		expect(undone.status).toBe(201);
		expect(await balanceOf(projectId)).toMatchObject({ used: 4, remaining: 0 });
		await remove(manager, projectId, units[0]!.id);
		expect(await balanceOf(projectId)).toMatchObject({ used: 4, remaining: 0 });
	});

	it("does not give a removed place to a new unit, only to the one removed", async () => {
		const projectId = await newProject(4);
		const { floor, units } = await ninthFloor(projectId);
		await markContent(projectId, units[0]!.id);
		await remove(manager, projectId, units[0]!.id);

		const stranger = await create(manager, projectId, [
			entry(floor.id, "unit", "905", 4),
		]);

		expect(stranger.status).toBe(409);
		expect(await balanceOf(projectId)).toMatchObject({ used: 4, remaining: 0 });
	});

	it("refuses a removed unit's id under another floor", async () => {
		const projectId = await newProject(10);
		const { floor, units } = await ninthFloor(projectId);
		await markContent(projectId, units[0]!.id);
		await remove(manager, projectId, units[0]!.id);
		const otherFloor = entry(floor.parentId, "floor", "10º andar", 1);

		const res = await create(manager, projectId, [
			otherFloor,
			{ ...units[0]!, parentId: otherFloor.id },
		]);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(LOCATION_ID_TAKEN);
		expect(await balanceOf(projectId)).toMatchObject({ used: 4 });
	});

	it("refuses a removed unit's id in another project", async () => {
		const projectId = await newProject(10);
		const otherProjectId = await newProject(10);
		const { units } = await ninthFloor(projectId);
		const other = await ninthFloor(otherProjectId, ["801"]);
		await markContent(projectId, units[0]!.id);
		await remove(manager, projectId, units[0]!.id);

		const res = await create(manager, otherProjectId, [
			{ ...units[0]!, parentId: other.floor.id },
		]);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(LOCATION_ID_TAKEN);
	});
});
