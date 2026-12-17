import { LOCATION_NOT_FOUND } from "@bluprint/shared";
import { randomUUID } from "node:crypto";
import { deliver, useFilesWorld } from "../../../test/files-support";
import {
	locationPendingPath,
	projectPendingPath,
} from "../../../test/pin-counts-support";
import { createSite } from "../../../test/plans-support";

const world = useFilesWorld();

describe("#487: who can read pending counts", () => {
	test.each(["manager", "assistant", "admin"] as const)(
		"the %s reads both counts on a visible project, including one with no pins",
		async (role) => {
			const site = await createSite(world);
			const person = world[role];

			const byLocation = await person.agent.get(
				projectPendingPath(site.projectId),
			);
			const byDiscipline = await person.agent.get(
				locationPendingPath(site.projectId, site.unit901),
			);

			expect([byLocation.status, byDiscipline.status]).toEqual([200, 200]);
			expect(byLocation.body).toEqual({ items: [] });
			expect(byDiscipline.body).toEqual({ items: [] });
		},
	);

	test.each(["unlinked", "otherAdmin"] as const)(
		"hides both counts from %s",
		async (role) => {
			const site = await createSite(world);
			const person = world[role];

			const byLocation = await person.agent.get(
				projectPendingPath(site.projectId),
			);
			const byDiscipline = await person.agent.get(
				locationPendingPath(site.projectId, site.unit901),
			);

			expect([byLocation.status, byDiscipline.status]).toEqual([404, 404]);
			expect(byLocation.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
			expect(byDiscipline.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
		},
	);

	test("still reads counts after the project is delivered", async () => {
		const site = await createSite(world);
		await deliver(world, site.projectId);

		const reply = await world.admin.agent.get(
			projectPendingPath(site.projectId),
		);

		expect(reply.status).toBe(200);
		expect(reply.body).toEqual({ items: [] });
	});

	test("answers LOCATION_NOT_FOUND for a missing location and for one in another visible project", async () => {
		const site = await createSite(world);
		const other = await createSite(world);

		const missing = await world.admin.agent.get(
			locationPendingPath(site.projectId, randomUUID()),
		);
		const elsewhere = await world.admin.agent.get(
			locationPendingPath(site.projectId, other.unit901),
		);

		expect([missing.status, elsewhere.status]).toEqual([404, 404]);
		expect(missing.body).toMatchObject({ code: LOCATION_NOT_FOUND });
		expect(elsewhere.body).toMatchObject({ code: LOCATION_NOT_FOUND });
	});
});
