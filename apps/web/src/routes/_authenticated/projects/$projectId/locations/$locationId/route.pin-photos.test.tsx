import type { Pin, Plan, ProjectSummary, Room } from "@bluprint/shared";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";

const sendPhotoFiles = vi.hoisted(() => vi.fn());
const rotateImage = vi.hoisted(() => vi.fn());
vi.mock("@/features/pins/api/photoUploads", async (original) => ({
	...(await original<typeof import("@/features/pins/api/photoUploads")>()),
	sendPhotoFiles,
}));
vi.mock("@/features/files/editImage", async (original) => ({
	...(await original<typeof import("@/features/files/editImage")>()),
	rotateImage,
}));

const plumbing = {
	...catalogDiscipline("Hidráulica", { type: "base" }),
	color: "#2563EB",
};
const general = catalogDiscipline("Geral", { type: "general" });
const unit = nth(ninth.units, 0);
const sala: Room = {
	id: nextId(),
	name: "Sala",
	typologyRoomId: null,
	renamed: false,
};
const plan: Plan = {
	id: nextId(),
	locationId: unit.id,
	disciplineId: general.id,
	fileId: nextId(),
	width: 800,
	height: 600,
	name: "Planta baixa 901",
	uploadedBy: signedIn.user.id,
	uploadedAt: "2026-01-01T00:00:00.000Z",
	supersededAt: null,
	pendingPins: 1,
};

function pinOf(photoCount: number, createdBy = signedIn.user.id): Pin {
	return {
		id: nextId(),
		projectId: OBRA.id,
		planId: plan.id,
		locationId: unit.id,
		number: 1,
		disciplineId: plumbing.id,
		roomId: sala.id,
		contractorId: null,
		title: "Registro pingando",
		description: null,
		x: 0.42,
		y: 0.3,
		status: "pending",
		createdBy,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		completedBy: null,
		completedAt: null,
		photos: Array.from({ length: photoCount }, (_, position) => ({
			id: nextId(),
			fileId: nextId(),
			thumbnailId: nextId(),
			position,
		})),
	};
}

function summaryOf(pin: Pin) {
	return {
		id: pin.id,
		projectId: pin.projectId,
		planId: pin.planId,
		locationId: pin.locationId,
		number: pin.number,
		disciplineId: pin.disciplineId,
		roomId: pin.roomId,
		contractorId: pin.contractorId,
		title: pin.title,
		x: pin.x,
		y: pin.y,
		status: pin.status,
		photoCount: pin.photos.length,
	};
}

type Call = { method: string; path: string; body: unknown };

function open(pin: Pin, summary: ProjectSummary = OBRA) {
	const base = `/api/projects/${OBRA.id}`;
	const calls: Call[] = [];
	stubApi(signedIn, {
		api: combine(
			(url, init) => {
				if (url.pathname.startsWith("/api/files/")) {
					return new Response(new Blob(["jpeg"], { type: "image/jpeg" }));
				}
				if (url.pathname.startsWith(`${base}/pins/${pin.id}/photos`)) {
					const method = init?.method ?? "GET";
					const body = init?.body ? JSON.parse(String(init.body)) : undefined;
					calls.push({ method, path: url.pathname.slice(base.length), body });
					const [, , , photoId, action] = url.pathname.split("/").slice(4);
					if (method === "DELETE") {
						pin.photos = pin.photos.filter(({ id }) => id !== photoId);
					}
					if (action === "replace") {
						pin.photos = pin.photos.map((photo) =>
							photo.id === photoId ? { ...photo, ...body } : photo,
						);
					}
					return json(pin);
				}
				if (url.pathname === `${base}/disciplines`) {
					return json({ items: [general, plumbing] });
				}
				if (url.pathname === `${base}/contractors`) return json({ items: [] });
				if (url.pathname === `${base}/locations/${unit.id}/plans`) {
					return json({ items: [plan] });
				}
				if (url.pathname === `${base}/plans/${plan.id}/pins`) {
					return json({ items: [summaryOf(pin)] });
				}
				if (url.pathname === `${base}/pins/${pin.id}`) return json(pin);
				return undefined;
			},
			api(several, summary, {
				[unit.id]: {
					rooms: [sala],
					disciplines: [
						{ id: plumbing.id, name: plumbing.name, applies: true },
					],
				},
			}),
		),
	});
	renderAt(pathOf(unit.id));
	return calls;
}

async function openPhoto(pin: Pin, position = 1) {
	const user = userEvent.setup({ delay: null });
	await user.click(
		await screen.findByRole("button", { name: new RegExp(pin.title) }),
	);
	await user.click(
		await screen.findByRole("button", { name: `Foto ${position}` }),
	);
	return { user, viewer: await screen.findByRole("dialog") };
}

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.clearAllMocks();
	localStorage.clear();
});

describe("#600: photos of a saved pin", () => {
	it("opens the viewer on a touch of the thumbnail, closes it with Concluir, and offers no Apagar on the last photo", async () => {
		const pin = pinOf(1);
		open(pin);
		const { user, viewer } = await openPhoto(pin);
		for (const name of ["Girar", "Recortar", "Trocar", "Concluir"]) {
			expect(within(viewer).getByRole("button", { name })).toBeVisible();
		}
		expect(within(viewer).queryByRole("button", { name: "Apagar" })).toBeNull();
		await user.click(within(viewer).getByRole("button", { name: "Concluir" }));
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("deletes a photo after the confirmation, through the API", async () => {
		const pin = pinOf(2);
		const [, second] = pin.photos;
		const calls = open(pin);
		const { user, viewer } = await openPhoto(pin, 2);
		await user.click(within(viewer).getByRole("button", { name: "Apagar" }));
		expect(calls).toEqual([]);
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Apagar",
			}),
		);
		await waitFor(() =>
			expect(calls).toEqual([
				{
					method: "DELETE",
					path: `/pins/${pin.id}/photos/${second?.id}`,
					body: undefined,
				},
			]),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("turns a photo, uploads the result under new files and replaces it in place", async () => {
		const image = {
			photo: new Blob(["p"], { type: "image/jpeg" }),
			thumbnail: new Blob(["t"], { type: "image/jpeg" }),
			width: 600,
			height: 800,
		};
		rotateImage.mockResolvedValue(image);
		sendPhotoFiles.mockResolvedValue(undefined);
		const pin = pinOf(1);
		const [photo] = pin.photos;
		const calls = open(pin);
		const { user, viewer } = await openPhoto(pin);
		await user.click(within(viewer).getByRole("button", { name: "Girar" }));
		await waitFor(() => expect(calls).toHaveLength(1));
		expect(calls[0]).toMatchObject({
			method: "POST",
			path: `/pins/${pin.id}/photos/${photo?.id}/replace`,
		});
		expect(calls[0]?.body).not.toMatchObject({ fileId: photo?.fileId });
		expect(sendPhotoFiles).toHaveBeenCalledOnce();
		expect(sendPhotoFiles.mock.calls[0]?.[1]).toMatchObject({
			id: photo?.id,
			image,
		});
	});

	it("hides the add button once the pin has three photos", async () => {
		open(pinOf(3));
		const user = userEvent.setup({ delay: null });
		await user.click(
			await screen.findByRole("button", { name: /Registro pingando/ }),
		);
		expect(await screen.findByRole("button", { name: "Foto 3" })).toBeVisible();
		expect(screen.queryByRole("button", { name: "Foto" })).toBeNull();
	});

	it("offers an assistant who did not create the pin no Apagar, and no edit in a delivered obra", async () => {
		const pin = pinOf(2, nextId());
		open(pin, { ...OBRA, role: "assistant" });
		const { viewer } = await openPhoto(pin);
		expect(within(viewer).getByRole("button", { name: "Girar" })).toBeVisible();
		expect(within(viewer).queryByRole("button", { name: "Apagar" })).toBeNull();
	});

	it("shows the photo in a delivered obra with only Concluir", async () => {
		const pin = pinOf(2);
		open(pin, { ...OBRA, status: "delivered" });
		const { viewer } = await openPhoto(pin);
		expect(
			within(viewer).getByRole("button", { name: "Concluir" }),
		).toBeVisible();
		for (const name of ["Girar", "Recortar", "Trocar", "Apagar"]) {
			expect(within(viewer).queryByRole("button", { name })).toBeNull();
		}
	});
});
