import { FileUpload, MAX_FILE_BYTES } from "@bluprint/shared";
import request from "supertest";
import { FIXTURES, fixtureBytes } from "../../test/fixtures/files-fixtures";
import {
	askLink,
	confirm,
	createProject,
	deliver,
	filesPath,
	linkFor,
	put,
	storedRow,
	uploadConfirmed,
	uploadRequest,
	useFilesWorld,
} from "../../test/files-support";

const world = useFilesWorld();

async function bytesBehind(location: string): Promise<Buffer> {
	const res = await fetch(location);
	expect(res.status).toBe(200);
	return Buffer.from(await res.arrayBuffer());
}

describe("asking for a link, uploading, confirming and opening", () => {
	test("a JPEG photo confirms with its size and dimensions, and opening redirects to its bytes", async () => {
		const projectId = await createProject(world);
		const { name, width, height } = FIXTURES.pinPhotoJpeg;
		const body = await uploadRequest(world, name, "pin_photo", "image/jpeg");

		const asked = await askLink(world.manager, projectId, body);
		expect(asked.status).toBe(201);
		expect((await storedRow(world, body.id))?.state).toBe("pending");
		await put(
			(asked.body as FileUpload).uploadUrl!,
			fixtureBytes(name),
			"image/jpeg",
		);
		const confirmed = await confirm(world.manager, projectId, body.id);
		const opened = await world.manager.agent.get(`/api/files/${body.id}`);

		expect(confirmed.status).toBe(200);
		expect(confirmed.body).toEqual({
			id: body.id,
			purpose: "pin_photo",
			contentType: "image/jpeg",
			size: fixtureBytes(name).length,
			width,
			height,
		});
		expect(opened.status).toBe(302);
		expect(await bytesBehind(opened.headers.location!)).toEqual(
			fixtureBytes(name),
		);
	});

	test("a PNG plan confirms with its dimensions", async () => {
		const projectId = await createProject(world);
		const { name, width, height } = FIXTURES.planPng;

		const confirmed = await uploadConfirmed(
			world,
			world.assistant,
			projectId,
			name,
			"plan",
			"image/png",
		);

		expect(confirmed).toMatchObject({
			contentType: "image/png",
			width,
			height,
		});
	});

	test("a sideways camera JPEG confirms with the dimensions a browser shows", async () => {
		const projectId = await createProject(world);
		const { name, width, height } = FIXTURES.cameraJpegTurned;

		const confirmed = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			name,
			"plan",
			"image/jpeg",
		);

		expect(confirmed).toMatchObject({ width, height });
	});

	test("opening the same file twice in the hour redirects to the same link", async () => {
		const projectId = await createProject(world);
		const { id } = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			FIXTURES.pinPhotoJpeg.name,
			"thumbnail",
			"image/jpeg",
		);

		const first = await world.manager.agent.get(`/api/files/${id}`);
		const second = await world.assistant.agent.get(`/api/files/${id}`);

		expect(second.headers.location).toBe(first.headers.location);
	});
});

describe("files that are refused", () => {
	test.each([
		["PDF bytes sent as PNG", FIXTURES.planPdf.name, "image/png"],
		["JPEG bytes sent as PNG", FIXTURES.pinPhotoJpeg.name, "image/png"],
		["PNG bytes sent as JPEG", FIXTURES.planPng.name, "image/jpeg"],
	] as const)(
		"%s are deleted with their record and answer 400 FILE_INVALID",
		async (_, fixture, contentType) => {
			const projectId = await createProject(world);
			const body = await uploadRequest(world, fixture, "plan", contentType);
			await put(
				await linkFor(world.manager, projectId, body),
				fixtureBytes(fixture),
				contentType,
			);
			const { storageKey } = (await storedRow(world, body.id))!;

			const res = await confirm(world.manager, projectId, body.id);

			expect(res.status).toBe(400);
			expect(res.body).toMatchObject({ code: "FILE_INVALID" });
			expect(await storedRow(world, body.id)).toBeUndefined();
			expect(await world.storage.getSize(storageKey)).toBeNull();
		},
	);

	test("a file larger than 20 MB is deleted with its record and answers 400 FILE_INVALID", async () => {
		const projectId = await createProject(world);
		const png = fixtureBytes(FIXTURES.planPng.name);
		const oversized = Buffer.concat([
			png,
			Buffer.alloc(MAX_FILE_BYTES + 1 - png.length),
		]);
		const body = {
			...(await uploadRequest(
				world,
				FIXTURES.planPng.name,
				"plan",
				"image/png",
			)),
			size: MAX_FILE_BYTES,
		};
		await put(
			await linkFor(world.manager, projectId, body),
			oversized,
			"image/png",
		);
		const { storageKey } = (await storedRow(world, body.id))!;

		const res = await confirm(world.manager, projectId, body.id);

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ code: "FILE_INVALID" });
		expect(await storedRow(world, body.id)).toBeUndefined();
		expect(await world.storage.getSize(storageKey)).toBeNull();
	});

	test("an empty upload is deleted with its record and answers 400 FILE_INVALID", async () => {
		const projectId = await createProject(world);
		const body = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		await put(
			await linkFor(world.manager, projectId, body),
			new Uint8Array(0),
			"image/png",
		);
		const { storageKey } = (await storedRow(world, body.id))!;

		const res = await confirm(world.manager, projectId, body.id);

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ code: "FILE_INVALID" });
		expect(await storedRow(world, body.id)).toBeUndefined();
		expect(await world.storage.getSize(storageKey)).toBeNull();
	});

	test("asking for a link for more than 20 MB answers 400 naming the size", async () => {
		const projectId = await createProject(world);
		const body = {
			...(await uploadRequest(
				world,
				FIXTURES.planPng.name,
				"plan",
				"image/png",
			)),
			size: MAX_FILE_BYTES + 1,
		};

		const res = await askLink(world.manager, projectId, body);

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({
			code: "VALIDATION_FAILED",
			errors: [expect.objectContaining({ pointer: "/body/size" })],
		});
		expect(await storedRow(world, body.id)).toBeUndefined();
	});

	test("confirming a file not uploaded yet answers 409 FILE_NOT_UPLOADED and keeps it pending", async () => {
		const projectId = await createProject(world);
		const body = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		await linkFor(world.manager, projectId, body);

		const res = await confirm(world.manager, projectId, body.id);

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "FILE_NOT_UPLOADED" });
		expect((await storedRow(world, body.id))?.state).toBe("pending");
	});

	test("a pending file does not open: 404 FILE_NOT_FOUND", async () => {
		const projectId = await createProject(world);
		const body = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		await linkFor(world.manager, projectId, body);

		const res = await world.manager.agent.get(`/api/files/${body.id}`);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "FILE_NOT_FOUND" });
	});
});

describe("another project's file", () => {
	test("confirming it under this project answers 404 FILE_NOT_FOUND", async () => {
		const projectId = await createProject(world);
		const otherProjectId = await createProject(world);
		const body = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		await put(
			await linkFor(world.manager, projectId, body),
			fixtureBytes(FIXTURES.planPng.name),
			"image/png",
		);

		const res = await confirm(world.manager, otherProjectId, body.id);

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ code: "FILE_NOT_FOUND" });
		expect((await storedRow(world, body.id))?.state).toBe("pending");
	});

	test("asking for a link with its id answers 409 FILE_ID_TAKEN", async () => {
		const projectId = await createProject(world);
		const otherProjectId = await createProject(world);
		const body = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		await linkFor(world.manager, projectId, body);

		const res = await askLink(world.manager, otherProjectId, body);

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "FILE_ID_TAKEN" });
		expect((await storedRow(world, body.id))?.projectId).toBe(projectId);
	});
});

describe("who may ask, confirm and open", () => {
	test("the manager, the assistant and the admin with no role in the project each upload and open", async () => {
		const projectId = await createProject(world);

		for (const person of [world.manager, world.assistant, world.admin]) {
			const { id } = await uploadConfirmed(
				world,
				person,
				projectId,
				FIXTURES.planPng.name,
				"plan",
				"image/png",
			);
			expect((await person.agent.get(`/api/files/${id}`)).status).toBe(302);
		}
	});

	test("someone without a link and another organization's admin get 404 on every route", async () => {
		const projectId = await createProject(world);
		const { id } = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		const body = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);

		for (const person of [world.unlinked, world.otherAdmin]) {
			for (const res of [
				await askLink(person, projectId, body),
				await confirm(person, projectId, id),
			]) {
				expect(res.status).toBe(404);
				expect(res.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
			}
			const opened = await person.agent.get(`/api/files/${id}`);
			expect(opened.status).toBe(404);
			expect(opened.body).toMatchObject({ code: "FILE_NOT_FOUND" });
		}
		expect(await storedRow(world, body.id)).toBeUndefined();
	});

	test("without a session every route answers 401", async () => {
		const projectId = await createProject(world);
		const body = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		const anonymous = request(world.server);

		for (const res of [
			await anonymous.post(filesPath(projectId)).send(body),
			await anonymous.post(filesPath(projectId, `/${body.id}/confirm`)),
			await anonymous.get(`/api/files/${body.id}`),
		]) {
			expect(res.status).toBe(401);
		}
		expect(await storedRow(world, body.id)).toBeUndefined();
	});

	test("a delivered project refuses a link and a confirm with 409 PROJECT_DELIVERED and still opens its files", async () => {
		const projectId = await createProject(world);
		const { id } = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		const pending = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		await put(
			await linkFor(world.manager, projectId, pending),
			fixtureBytes(FIXTURES.planPng.name),
			"image/png",
		);
		await deliver(world, projectId);
		const another = await uploadRequest(
			world,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);

		for (const res of [
			await askLink(world.admin, projectId, another),
			await confirm(world.admin, projectId, pending.id),
		]) {
			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		}
		expect((await world.manager.agent.get(`/api/files/${id}`)).status).toBe(
			302,
		);
		expect(await storedRow(world, another.id)).toBeUndefined();
		expect((await storedRow(world, pending.id))?.state).toBe("pending");
	});
});
