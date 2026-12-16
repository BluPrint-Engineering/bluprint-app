import { removeLocationResultSchema } from "@bluprint/shared";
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
	remove,
	useRemoveLocationWorld,
} from "../../test/remove-location-support";
import { UnitsService } from "./units.service";

useRemoveLocationWorld();

// ADR 0074, RF-218: a unit that received content, in itself or in a floor above it, stays spent after removal.
describe("a unit or common area that received content stays used for good", () => {
	const markContent = (projectId: string, locationId: string) =>
		app
			.get<TransactionHost<DatabaseAdapter>>(TransactionHost)
			.withTransaction(() =>
				app.get(UnitsService).markContent(projectId, locationId),
			);

	it("keeps the place of a marked unit when it is removed, and gives back an unmarked one", async () => {
		const projectId = await newProject(10);
		const { units } = await ninthFloor(projectId);
		await markContent(projectId, units[0]!.id);

		const marked = await remove(manager, projectId, units[0]!.id);
		expect(marked.status).toBe(200);
		expect(
			removeLocationResultSchema.parse(marked.body).withContentIds,
		).toEqual([units[0]!.id]);
		expect(await balanceOf(projectId)).toEqual({
			reserved: 10,
			used: 4,
			remaining: 6,
		});

		const plain = await remove(manager, projectId, units[1]!.id);
		expect(plain.status).toBe(200);
		expect(removeLocationResultSchema.parse(plain.body).withContentIds).toEqual(
			[],
		);
		expect(await balanceOf(projectId)).toEqual({
			reserved: 10,
			used: 3,
			remaining: 7,
		});
	});

	it("marks the units and common areas under a floor at that moment, not the ones made later", async () => {
		const projectId = await newProject(10);
		const { floor, units } = await ninthFloor(projectId, ["901", "902"]);
		const hall = entry(floor.id, "common_area", "Hall", 5);
		expect((await create(manager, projectId, [hall])).status).toBe(201);
		await markContent(projectId, floor.id);
		const later = entry(floor.id, "unit", "903", 6);
		expect((await create(manager, projectId, [later])).status).toBe(201);

		expect(
			removeLocationResultSchema
				.parse((await remove(manager, projectId, floor.id)).body)
				.withContentIds.sort(),
		).toEqual([units[0]!.id, units[1]!.id, hall.id].sort());
		expect(await balanceOf(projectId)).toEqual({
			reserved: 10,
			used: 3,
			remaining: 7,
		});
	});

	it("takes the place back when the removal is undone, and only for what comes back marked", async () => {
		const projectId = await newProject(4);
		const { units } = await ninthFloor(projectId);
		await markContent(projectId, units[0]!.id);
		const removed = removeLocationResultSchema.parse(
			(await remove(manager, projectId, units[0]!.id)).body,
		);
		expect(await balanceOf(projectId)).toMatchObject({ used: 4, remaining: 0 });

		const undone = await create(manager, projectId, [
			{
				...units[0]!,
				hadContent: removed.withContentIds.includes(units[0]!.id),
			},
		]);

		expect(undone.status).toBe(201);
		expect(await balanceOf(projectId)).toMatchObject({ used: 4, remaining: 0 });
		const again = await remove(manager, projectId, units[0]!.id);
		expect(removeLocationResultSchema.parse(again.body).withContentIds).toEqual(
			[units[0]!.id],
		);
	});

	it("does not let a new unit claim a removed place by saying it had content", async () => {
		const projectId = await newProject(4);
		const { units } = await ninthFloor(projectId, ["901", "902", "903"]);
		await remove(manager, projectId, units[2]!.id);

		const fresh = entry(units[0]!.parentId, "unit", "904", 3);
		const res = await create(manager, projectId, [
			{ ...fresh, hadContent: true },
		]);

		expect(res.status).toBe(201);
		expect(await balanceOf(projectId)).toMatchObject({ used: 3 });
		const removed = await remove(manager, projectId, fresh.id);
		expect(
			removeLocationResultSchema.parse(removed.body).withContentIds,
		).toEqual([]);
	});
});
