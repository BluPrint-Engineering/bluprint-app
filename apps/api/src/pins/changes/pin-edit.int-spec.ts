import { type Pin, pinSchema } from "@bluprint/shared";
import { useFilesWorld } from "../../../test/files-support";
import {
	addKitchen,
	createContractor,
	createdPin,
	createPin,
	deactivateContractor,
	editPin,
	pinPath,
	pinSite,
} from "../../../test/pins-support";
import { lastActivity, setActivityLongAgo } from "../../../test/plans-support";

const world = useFilesWorld();

async function readPin(projectId: string, id: string): Promise<Pin> {
	const res = await world.manager.agent.get(pinPath(projectId, id));
	expect(res.status).toBe(200);
	return pinSchema.parse(res.body);
}

describe("#484: editing a pin", () => {
	test("changes title, description, room and contractor and keeps discipline, position, number and photos", async () => {
		const { site, created } = await createdPin(world);
		const roomId = await addKitchen(world, site.projectId, site.unit901);
		const contractorId = await createContractor(
			world,
			site.projectId,
			site.hidraulica,
		);
		await setActivityLongAgo(world, site.projectId);

		const patch = await editPin(world.assistant, site.projectId, created.id, {
			title: "  Infiltração no teto  ",
			description: "Mancha perto da luminária.",
			roomId,
			contractorId,
			disciplineId: site.eletrica,
			x: 0.1,
			y: 0.9,
		});

		expect(patch.status).toBe(200);
		const { updatedAt, ...edited } = pinSchema.parse(patch.body);
		const { updatedAt: before, ...kept } = created;
		expect(edited).toEqual({
			...kept,
			title: "Infiltração no teto",
			description: "Mancha perto da luminária.",
			roomId,
			contractorId,
		});
		expect(new Date(updatedAt).getTime()).toBeGreaterThan(
			new Date(before).getTime(),
		);
		expect(await lastActivity(world, site.projectId)).toEqual(
			new Date(updatedAt),
		);
		expect(await readPin(site.projectId, created.id)).toEqual(patch.body);
	});

	test("clears the description with an empty string and the contractor with null", async () => {
		const { site, input } = await pinSite(world);
		const contractorId = await createContractor(
			world,
			site.projectId,
			site.hidraulica,
		);
		const post = await createPin(world.manager, site.projectId, {
			...input,
			contractorId,
		});
		expect(post.status).toBe(201);

		const patch = await editPin(world.manager, site.projectId, input.id, {
			description: "   ",
			contractorId: null,
		});

		expect(patch.status).toBe(200);
		expect(patch.body).toMatchObject({
			title: "Vazamento no rodapé",
			description: null,
			contractorId: null,
		});
	});

	test("refuses a room of another location, no room where the location has rooms, and a contractor of another discipline, changing nothing", async () => {
		const { site, input } = await pinSite(world);
		const kitchen = await addKitchen(world, site.projectId, site.unit901);
		const nextDoor = await addKitchen(world, site.projectId, site.unit902);
		const electrician = await createContractor(
			world,
			site.projectId,
			site.eletrica,
		);
		const post = await createPin(world.manager, site.projectId, {
			...input,
			roomId: kitchen,
		});
		expect(post.status).toBe(201);
		const created = pinSchema.parse(post.body);

		const replies = await Promise.all([
			editPin(world.manager, site.projectId, created.id, {
				title: "Outro título",
				roomId: nextDoor,
			}),
			editPin(world.manager, site.projectId, created.id, { roomId: null }),
			editPin(world.manager, site.projectId, created.id, {
				title: "Outro título",
				contractorId: electrician,
			}),
		]);

		expect(replies.map(({ status }) => status)).toEqual([400, 400, 409]);
		expect(replies.map(({ body }) => (body as { code: string }).code)).toEqual([
			"PIN_ROOM_INVALID",
			"PIN_ROOM_REQUIRED",
			"PIN_CONTRACTOR_INVALID",
		]);
		expect(await readPin(site.projectId, created.id)).toEqual(created);
	});

	test("keeps a contractor sent unchanged after it was deactivated", async () => {
		const { site, input } = await pinSite(world);
		const contractorId = await createContractor(
			world,
			site.projectId,
			site.hidraulica,
		);
		const post = await createPin(world.manager, site.projectId, {
			...input,
			contractorId,
		});
		expect(post.status).toBe(201);
		await deactivateContractor(world, site.projectId, contractorId);

		const patch = await editPin(world.manager, site.projectId, input.id, {
			title: "Vazamento no rodapé da cozinha",
			contractorId,
		});

		expect(patch.status).toBe(200);
		expect(patch.body).toMatchObject({
			title: "Vazamento no rodapé da cozinha",
			contractorId,
		});
	});

	test.each([
		{ name: "an empty body", body: {} },
		{ name: "only discipline and position", body: { x: 0.5, y: 0.5 } },
		{ name: "a blank title", body: { title: "   " } },
		{ name: "a title over 60 characters", body: { title: "a".repeat(61) } },
	])("refuses $name with 400", async ({ body }) => {
		const { site, created } = await createdPin(world);

		const patch = await editPin(
			world.manager,
			site.projectId,
			created.id,
			body,
		);

		expect(patch.status).toBe(400);
		expect(patch.body).toMatchObject({ code: "VALIDATION_FAILED" });
		expect(await readPin(site.projectId, created.id)).toEqual(created);
	});

	test("the last write wins and keeps the fields it did not send", async () => {
		const { site, created } = await createdPin(world);

		const first = await editPin(world.manager, site.projectId, created.id, {
			title: "Rodapé solto",
			description: "Peça descolada.",
		});
		const second = await editPin(world.assistant, site.projectId, created.id, {
			title: "Rodapé quebrado",
		});

		expect([first.status, second.status]).toEqual([200, 200]);
		expect(await readPin(site.projectId, created.id)).toMatchObject({
			title: "Rodapé quebrado",
			description: "Peça descolada.",
		});
	});

	test("simultaneous edits both succeed and the later one stays", async () => {
		const { site, created } = await createdPin(world);

		const replies = await Promise.all(
			["Rodapé solto", "Rodapé quebrado"].map((title) =>
				editPin(world.manager, site.projectId, created.id, { title }),
			),
		);

		expect(replies.map(({ status }) => status)).toEqual([200, 200]);
		const [later] = replies
			.map(({ body }) => pinSchema.parse(body))
			.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
		expect(await readPin(site.projectId, created.id)).toEqual(later);
	});
});
