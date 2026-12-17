import type { Contractor, CreatePin } from "@bluprint/shared";
import {
	askLink,
	newFileId,
	uploadRequest,
	useFilesWorld,
} from "../../test/files-support";
import { FIXTURES } from "../../test/fixtures/files-fixtures";
import {
	createPin,
	pinPhotoInput,
	pinSite,
	savePinPlan,
} from "../../test/pins-support";
import { createSite } from "../../test/plans-support";

const world = useFilesWorld();

const invalidRequests: {
	name: string;
	change: (input: CreatePin) => Partial<CreatePin>;
}[] = [
	{ name: "x below zero", change: () => ({ x: -0.01 }) },
	{ name: "y above one", change: () => ({ y: 1.01 }) },
	{ name: "no photos", change: () => ({ photos: [] }) },
	{ name: "four photos", change: ({ photos }) => ({ photos }) },
	{ name: "an empty title", change: () => ({ title: "   " }) },
	{
		name: "a title over 60 characters",
		change: () => ({
			title: "Vazamento na tubulação de água fria da bancada da cozinha 901",
		}),
	},
];

describe("#474: the pin creation rules", () => {
	let context: Awaited<ReturnType<typeof pinSite>>;

	beforeAll(async () => {
		context = await pinSite(world);
		const { site, input } = context;
		while (input.photos.length < 4)
			input.photos.push(await pinPhotoInput(world, site.projectId));
	});

	test.each(invalidRequests)("refuses $name", async ({ change }) => {
		const { site, input } = context;
		const valid = { ...input, photos: input.photos.slice(0, 1) };
		const res = await createPin(world.manager, site.projectId, {
			...valid,
			...change(input),
		});

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
	});

	test.each(["photo", "thumbnail"] as const)(
		"refuses a %s confirmed in another project",
		async (kind) => {
			const { site, input } = await pinSite(world);
			const other = await createSite(world);
			const wrong = await pinPhotoInput(world, other.projectId);
			const photo = input.photos[0]!;
			const photos = [
				kind === "photo"
					? { ...photo, fileId: wrong.fileId }
					: { ...photo, thumbnailId: wrong.thumbnailId },
			];

			const post = await createPin(world.manager, site.projectId, {
				...input,
				photos,
			});

			expect(post.status).toBe(409);
			expect(post.body).toMatchObject({ code: "FILE_NOT_READY" });
		},
	);

	test("refuses a thumbnail before confirmation", async () => {
		const { site, input } = await pinSite(world);
		const pending = await uploadRequest(
			world,
			FIXTURES.pinPhotoJpeg.name,
			"thumbnail",
			"image/jpeg",
		);
		const link = await askLink(world.manager, site.projectId, pending);
		expect(link.status).toBe(201);

		const post = await createPin(world.manager, site.projectId, {
			...input,
			photos: [{ ...input.photos[0]!, thumbnailId: pending.id }],
		});

		expect(post.status).toBe(409);
		expect(post.body).toMatchObject({ code: "FILE_NOT_READY" });
	});

	test.each(["missing", "general"] as const)(
		"refuses a %s specific discipline on the General plan",
		async (kind) => {
			const { site, input } = await pinSite(world);
			const post = await createPin(world.manager, site.projectId, {
				...input,
				disciplineId: kind === "general" ? site.geral : undefined,
			});

			expect(post.status).toBe(400);
			expect(post.body).toMatchObject({ code: "PIN_DISCIPLINE_REQUIRED" });
		},
	);

	test("refuses a different discipline on a discipline plan", async () => {
		const { site, input } = await pinSite(world);
		const electrical = await savePinPlan(
			world,
			site,
			site.unit901,
			site.eletrica,
		);

		const post = await createPin(world.manager, site.projectId, {
			...input,
			planId: electrical.id,
		});

		expect(post.status).toBe(400);
		expect(post.body).toMatchObject({ code: "PIN_DISCIPLINE_MISMATCH" });
	});

	test("inherits the discipline of a floor plan and leaves room empty", async () => {
		const { site, input } = await pinSite(world);
		const electrical = await savePinPlan(
			world,
			site,
			site.floor,
			site.eletrica,
		);

		const post = await createPin(world.manager, site.projectId, {
			...input,
			planId: electrical.id,
			disciplineId: undefined,
		});

		expect(post.status).toBe(201);
		expect(post.body).toMatchObject({
			disciplineId: site.eletrica,
			locationId: site.floor,
			roomId: null,
		});
	});

	test("refuses a discipline turned off at the location of the General plan", async () => {
		const { site, input } = await pinSite(world);
		const off = await world.manager.agent
			.put(
				`/api/projects/${site.projectId}/locations/${site.unit901}/disciplines/${site.hidraulica}`,
			)
			.send({ applies: false });
		expect(off.status).toBe(200);

		const post = await createPin(world.manager, site.projectId, input);

		expect(post.status).toBe(409);
		expect(post.body).toMatchObject({ code: "DISCIPLINE_NOT_APPLIED" });
	});

	test("refuses a missing room at a location that has rooms", async () => {
		const { site, input } = await pinSite(world);
		await addKitchen(site.projectId, site.unit901);

		const post = await createPin(world.manager, site.projectId, input);

		expect(post.status).toBe(400);
		expect(post.body).toMatchObject({ code: "PIN_ROOM_REQUIRED" });
	});

	test("refuses a room from a different location", async () => {
		const { site, input } = await pinSite(world);
		const roomId = await addKitchen(site.projectId, site.unit902);

		const post = await createPin(world.manager, site.projectId, {
			...input,
			roomId,
		});

		expect(post.status).toBe(400);
		expect(post.body).toMatchObject({ code: "PIN_ROOM_INVALID" });
	});

	test("records the chosen room and an active contractor serving the pin's discipline", async () => {
		const { site, input } = await pinSite(world);
		const contractorId = await createContractor(
			site.projectId,
			site.hidraulica,
		);
		const roomId = await addKitchen(site.projectId, site.unit901);

		const post = await createPin(world.manager, site.projectId, {
			...input,
			contractorId,
			roomId,
		});

		expect(post.status).toBe(201);
		expect(post.body).toMatchObject({ contractorId, roomId });
	});

	test.each(["deactivated", "incompatible"] as const)(
		"refuses a %s contractor",
		async (kind) => {
			const { site, input } = await pinSite(world);
			const contractorId = await createContractor(
				site.projectId,
				kind === "deactivated" ? site.hidraulica : site.eletrica,
			);
			if (kind === "deactivated") {
				const deactivate = await world.manager.agent.post(
					`/api/projects/${site.projectId}/contractors/${contractorId}/deactivate`,
				);
				expect(deactivate.status).toBe(200);
			}

			const post = await createPin(world.manager, site.projectId, {
				...input,
				contractorId,
			});

			expect(post.status).toBe(409);
			expect(post.body).toMatchObject({ code: "PIN_CONTRACTOR_INVALID" });
		},
	);

	test("refuses a new pin on a superseded plan", async () => {
		const { site, input } = await pinSite(world);
		await savePinPlan(world, site, site.unit901, site.geral, "Planta R01");

		const post = await createPin(world.manager, site.projectId, input);

		expect(post.status).toBe(409);
		expect(post.body).toMatchObject({ code: "PIN_PLAN_SUPERSEDED" });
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
		.send({ name: "Moinhos Instalações", disciplineIds: [disciplineId] });
	expect(updated.status).toBe(200);
	return id;
}

async function addKitchen(
	projectId: string,
	locationId: string,
): Promise<string> {
	const id = await newFileId(world);
	const post = await world.manager.agent
		.post(`/api/projects/${projectId}/locations/${locationId}/rooms`)
		.send({ id, name: "Cozinha" });
	expect(post.status).toBe(201);
	return id;
}
