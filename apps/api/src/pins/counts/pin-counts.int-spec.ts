import type { Contractor, PlanList } from "@bluprint/shared";
import { useFilesWorld } from "../../../test/files-support";
import {
	byId,
	completePin,
	locationPendingPath,
	projectPendingPath,
} from "../../../test/pin-counts-support";
import {
	createPin,
	pinInput,
	pinSite,
	savePinPlan,
} from "../../../test/pins-support";
import { locationPlansPath } from "../../../test/plans-support";

const world = useFilesWorld();

describe("#487: pending pin counts", () => {
	test("sums the own plan, General and a previous revision, and skips a completed pin", async () => {
		const { site, input } = await pinSite(world);
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);

		const currentGeneral = await savePinPlan(
			world,
			site,
			site.unit901,
			site.geral,
			"Planta R01",
		);
		const stillPending = await pinInput(
			world,
			site.projectId,
			currentGeneral.id,
			site.hidraulica,
		);
		expect(
			(await createPin(world.manager, site.projectId, stillPending)).status,
		).toBe(201);
		const completed = await pinInput(
			world,
			site.projectId,
			currentGeneral.id,
			site.hidraulica,
		);
		expect(
			(await createPin(world.manager, site.projectId, completed)).status,
		).toBe(201);
		await completePin(world, completed.id, world.manager.userId);

		const electrical = await savePinPlan(
			world,
			site,
			site.unit901,
			site.eletrica,
		);
		expect(
			(
				await createPin(
					world.manager,
					site.projectId,
					await pinInput(world, site.projectId, electrical.id),
				)
			).status,
		).toBe(201);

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

		const byDiscipline = await world.assistant.agent.get(
			locationPendingPath(site.projectId, site.unit901),
		);
		const byLocation = await world.manager.agent.get(
			projectPendingPath(site.projectId),
		);

		expect(byDiscipline.status).toBe(200);
		expect(byDiscipline.body).toEqual({
			items: byId([
				{ disciplineId: site.eletrica, pendingPins: 1 },
				{ disciplineId: site.hidraulica, pendingPins: 2 },
			]),
		});
		expect(byLocation.status).toBe(200);
		expect(byLocation.body).toEqual({
			items: byId([
				{ locationId: site.unit901, pendingPins: 3 },
				{ locationId: site.unit902, pendingPins: 1 },
			]),
		});
	});

	test("plan and contractor lists count only their own pending pins", async () => {
		const { site, plan, input } = await pinSite(world);
		const contractorId = await createContractor(
			site.projectId,
			site.hidraulica,
		);
		expect(
			(
				await createPin(world.manager, site.projectId, {
					...input,
					contractorId,
				})
			).status,
		).toBe(201);
		const done = await pinInput(
			world,
			site.projectId,
			plan.id,
			site.hidraulica,
		);
		expect(
			(
				await createPin(world.manager, site.projectId, {
					...done,
					contractorId,
				})
			).status,
		).toBe(201);
		await completePin(world, done.id, world.manager.userId);

		const electrical = await savePinPlan(
			world,
			site,
			site.unit901,
			site.eletrica,
		);
		expect(
			(
				await createPin(
					world.manager,
					site.projectId,
					await pinInput(world, site.projectId, electrical.id),
				)
			).status,
		).toBe(201);

		const plans = await world.assistant.agent.get(
			locationPlansPath(site.projectId, site.unit901),
		);
		const contractors = await world.assistant.agent.get(
			`/api/projects/${site.projectId}/contractors`,
		);

		expect(plans.status).toBe(200);
		const listed = plans.body as PlanList;
		expect(listed.items).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ id: plan.id, pendingPins: 1 }),
				expect.objectContaining({ id: electrical.id, pendingPins: 1 }),
			]),
		);
		expect(listed.items.find(({ id }) => id === plan.id)?.pendingPins).toBe(1);
		expect(contractors.status).toBe(200);
		expect(contractors.body).toMatchObject({
			items: [{ id: contractorId, pendingPins: 1 }],
		});
	});
});

async function createContractor(
	projectId: string,
	disciplineId: string,
): Promise<string> {
	const path = `/api/projects/${projectId}/contractors`;
	const created = await world.manager.agent
		.post(path)
		.send({ name: "Moinhos Instalações" });
	expect(created.status).toBe(201);
	const id = (created.body as Contractor).id;
	const updated = await world.manager.agent
		.patch(`${path}/${id}`)
		.send({ disciplineIds: [disciplineId] });
	expect(updated.status).toBe(200);
	return id;
}
