import { useFilesWorld } from "../../../test/files-support";
import { byId, projectPendingPath } from "../../../test/pin-counts-support";
import {
	createPin,
	pinInput,
	pinSite,
	savePinPlan,
} from "../../../test/pins-support";
import { pinQueriesDuring } from "../../../test/pin-query-count";
import { location } from "../../db/schema";

const world = useFilesWorld();
const UNITS = 500;

describe("#487: facade counts in one query", () => {
	test("a 500-unit project answers pending pins by location from one pin query", async () => {
		const { site, input } = await pinSite(world);
		await world.db.insert(location).values(
			Array.from({ length: UNITS - 2 }, (_, index) => ({
				projectId: site.projectId,
				parentId: site.floor,
				type: "unit" as const,
				name: `U${String(index + 1).padStart(3, "0")}`,
				position: index + 2,
			})),
		);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);
		const nextDoor = await savePinPlan(
			world,
			site,
			site.unit902,
			site.hidraulica,
		);
		expect(
			(
				await createPin(
					world.manager,
					site.projectId,
					await pinInput(world, site.projectId, nextDoor.id),
				)
			).status,
		).toBe(201);

		const { result, queries } = await pinQueriesDuring(world.db, () =>
			world.assistant.agent.get(projectPendingPath(site.projectId)),
		);

		expect(result.status).toBe(200);
		expect(result.body).toEqual({
			items: byId([
				{ locationId: site.unit901, pendingPins: 1 },
				{ locationId: site.unit902, pendingPins: 1 },
			]),
		});
		expect(queries).toHaveLength(1);
		expect(queries[0]).toEqual(expect.stringMatching(/group by/i));
	});
});
