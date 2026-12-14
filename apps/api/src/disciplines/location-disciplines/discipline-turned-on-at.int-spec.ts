import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { discipline } from "../../db/schema";
import {
	admin,
	createSite,
	db,
	readDisciplines,
	toggle,
	useLocationDisciplinesWorld,
} from "../../../test/location-disciplines-support";

useLocationDisciplinesWorld();

const post = (
	projectId: string,
	body: { id: string; name: string; appliesEverywhere: boolean },
	turnedOnAt: string,
) =>
	admin.agent
		.post(`/api/projects/${projectId}/disciplines`)
		.send({ ...body, turnedOnAt });

const appliesAt = async (projectId: string, locationId: string, id: string) =>
	(await readDisciplines(projectId, locationId)).find((each) => each.id === id)
		?.applies;

describe("POST /api/projects/:id/disciplines with turnedOnAt", () => {
	test.each([true, false])(
		"turns the discipline on in the tower it was created from when appliesEverywhere is %j, and leaves the floor and the unit to the scope",
		async (appliesEverywhere) => {
			const site = await createSite();
			const id = randomUUID();

			const res = await post(
				site.projectId,
				{ id, name: "Gesso", appliesEverywhere },
				site.tower,
			);

			expect(res.status).toBe(201);
			expect(await appliesAt(site.projectId, site.tower, id)).toBe(true);
			expect(await appliesAt(site.projectId, site.floor, id)).toBe(false);
			expect(await appliesAt(site.projectId, site.u201, id)).toBe(
				appliesEverywhere,
			);
		},
	);

	test("turns it on in a common area created from there, even when it is only where turned on", async () => {
		const site = await createSite();
		const id = randomUUID();

		await post(
			site.projectId,
			{ id, name: "Piscina", appliesEverywhere: false },
			site.hall,
		);

		expect(await appliesAt(site.projectId, site.hall, id)).toBe(true);
		expect(await appliesAt(site.projectId, site.u201, id)).toBe(false);
	});

	test("creates nothing when the location does not exist", async () => {
		const site = await createSite();
		const id = randomUUID();

		const res = await post(
			site.projectId,
			{ id, name: "Gesso", appliesEverywhere: true },
			randomUUID(),
		);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "LOCATION_NOT_FOUND" });
		expect(
			await db.select().from(discipline).where(eq(discipline.id, id)),
		).toEqual([]);
	});

	test("repeating the id after a lost answer changes nothing, a turn-off in between included", async () => {
		const site = await createSite();
		const id = randomUUID();
		const body = { id, name: "Gesso", appliesEverywhere: false };

		await post(site.projectId, body, site.floor);
		await toggle(admin, site, site.floor, id, false);
		const again = await post(site.projectId, body, site.floor);
		const elsewhere = await post(site.projectId, body, site.u201);

		expect(again.status).toBe(201);
		expect(elsewhere.status).toBe(201);
		expect(await appliesAt(site.projectId, site.floor, id)).toBe(false);
		expect(await appliesAt(site.projectId, site.u201, id)).toBe(false);
	});
});
