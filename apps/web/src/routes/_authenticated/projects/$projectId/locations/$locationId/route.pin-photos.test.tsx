import type { ListedPlan, Pin, ProjectSummary, Room } from "@bluprint/shared";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetUnsavedPhotos } from "@/features/pins/PinDetail/unsavedPhotos";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { planFile } from "@/test/planImageLink";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";

const uploadPhoto = vi.hoisted(() => vi.fn());
const reduceImage = vi.hoisted(() => vi.fn());
const rotateImage = vi.hoisted(() => vi.fn());
const cropImage = vi.hoisted(() => vi.fn());
vi.mock("@/features/pins/api/photoUploads", async (original) => ({
	...(await original<typeof import("@/features/pins/api/photoUploads")>()),
	uploadPhoto,
}));
vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage,
}));
vi.mock("@/features/files/editImage", async (original) => ({
	...(await original<typeof import("@/features/files/editImage")>()),
	rotateImage,
	cropImage,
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
const plan: ListedPlan = {
	id: nextId(),
	locationId: unit.id,
	disciplineId: general.id,
	...planFile(),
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

const reduced = {
	photo: new Blob(["p"], { type: "image/jpeg" }),
	thumbnail: new Blob(["t"], { type: "image/jpeg" }),
	width: 800,
	height: 600,
};

type Call = { method: string; path: string; body: unknown };

function open(pin: Pin, summary: ProjectSummary = OBRA, deleteFails = false) {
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
					if (method === "DELETE" && deleteFails) {
						return json({ message: "boom" }, 500);
					}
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
	forgetUnsavedPhotos();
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

	it("says the photo was not deleted, and keeps it, when Apagar fails", async () => {
		const pin = pinOf(2);
		open(pin, OBRA, true);
		const { user, viewer } = await openPhoto(pin, 2);
		await user.click(within(viewer).getByRole("button", { name: "Apagar" }));
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Apagar",
			}),
		);
		expect(await within(viewer).findByRole("alert")).toHaveTextContent(
			"Foto não apagada.",
		);
		expect(
			screen.getByRole("dialog", { name: "Foto 2 de 2" }),
		).toBeInTheDocument();
		expect(
			within(viewer).queryByRole("button", { name: "Tentar de novo" }),
		).toBeNull();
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
		uploadPhoto.mockResolvedValue(undefined);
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
		expect(uploadPhoto).toHaveBeenCalledOnce();
		const sent = uploadPhoto.mock.calls[0]?.[1];
		expect(sent.image).toBe(image);
		expect(sent.fileId).not.toBe(photo?.fileId);
		expect(calls[0]?.body).toEqual({
			fileId: sent.fileId,
			thumbnailId: sent.thumbnailId,
		});
	});

	it("crops only after Confirmar, and Cancelar leaves the saved photo untouched", async () => {
		const image = {
			photo: new Blob(["p"], { type: "image/jpeg" }),
			thumbnail: new Blob(["t"], { type: "image/jpeg" }),
			width: 800,
			height: 600,
		};
		cropImage.mockResolvedValue(image);
		uploadPhoto.mockResolvedValue(undefined);
		const pin = pinOf(1);
		const calls = open(pin);
		const { user, viewer } = await openPhoto(pin);
		await user.click(within(viewer).getByRole("button", { name: "Recortar" }));
		await user.click(within(viewer).getByRole("button", { name: "Cancelar" }));
		expect(
			within(viewer).getByRole("button", { name: "Recortar" }),
		).toBeVisible();
		expect(cropImage).not.toHaveBeenCalled();
		expect(calls).toEqual([]);

		await user.click(within(viewer).getByRole("button", { name: "Recortar" }));
		await user.click(within(viewer).getByRole("button", { name: "Confirmar" }));
		await waitFor(() => expect(calls).toHaveLength(1));
		expect(cropImage.mock.calls[0]?.[1]).toEqual({
			x: 0.1,
			y: 0.1,
			width: 0.8,
			height: 0.8,
		});
		expect(calls[0]?.path).toBe(
			`/pins/${pin.id}/photos/${pin.photos[0]?.id}/replace`,
		);
	});

	it("tells the person when more photos were chosen than fit, and adds only what fits", async () => {
		reduceImage.mockResolvedValue({
			photo: new Blob(["p"], { type: "image/jpeg" }),
			thumbnail: new Blob(["t"], { type: "image/jpeg" }),
			width: 800,
			height: 600,
		});
		uploadPhoto.mockResolvedValue(undefined);
		const pin = pinOf(1);
		const calls = open(pin);
		const user = userEvent.setup({ delay: null });
		await user.click(
			await screen.findByRole("button", { name: /Registro pingando/ }),
		);
		const files = ["a", "b", "c"].map(
			(name) => new File(["x"], `${name}.jpg`, { type: "image/jpeg" }),
		);
		await user.upload(await screen.findByTestId("photo-input"), files);
		await waitFor(() => expect(calls).toHaveLength(2));
		expect(await screen.findByText("Cabem só 3 fotos.")).toBeVisible();
	});

	it("keeps an added photo in the row when saving fails and resends the same ids on Tentar de novo", async () => {
		reduceImage.mockResolvedValue({
			photo: new Blob(["p"], { type: "image/jpeg" }),
			thumbnail: new Blob(["t"], { type: "image/jpeg" }),
			width: 800,
			height: 600,
		});
		uploadPhoto
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(undefined);
		const pin = pinOf(1);
		const calls = open(pin);
		const user = userEvent.setup({ delay: null });
		await user.click(
			await screen.findByRole("button", { name: /Registro pingando/ }),
		);
		await user.upload(
			await screen.findByTestId("photo-input"),
			new File(["x"], "a.jpg", { type: "image/jpeg" }),
		);
		expect(await screen.findByAltText("Foto ainda não salva")).toBeVisible();
		expect(calls).toEqual([]);
		await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
		await waitFor(() => expect(calls).toHaveLength(1));
		expect(uploadPhoto).toHaveBeenCalledTimes(2);
		expect(uploadPhoto.mock.calls[1]?.[1]).toBe(uploadPhoto.mock.calls[0]?.[1]);
		const [attempt] = uploadPhoto.mock.calls.map((call) => call[1]);
		const { id, fileId, thumbnailId } = attempt;
		expect(calls[0]?.body).toEqual({ id, fileId, thumbnailId });
		await waitFor(() =>
			expect(screen.queryByAltText("Foto ainda não salva")).toBeNull(),
		);
	});

	it("keeps an edited photo in the viewer when saving fails and resends the same files on Tentar de novo", async () => {
		const image = {
			photo: new Blob(["p"], { type: "image/jpeg" }),
			thumbnail: new Blob(["t"], { type: "image/jpeg" }),
			width: 600,
			height: 800,
		};
		rotateImage.mockResolvedValue(image);
		uploadPhoto
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(undefined);
		const pin = pinOf(1);
		const calls = open(pin);
		const { user, viewer } = await openPhoto(pin);
		await user.click(within(viewer).getByRole("button", { name: "Girar" }));
		await user.click(
			await within(viewer).findByRole("button", { name: "Tentar de novo" }),
		);
		await waitFor(() => expect(calls).toHaveLength(1));
		expect(rotateImage).toHaveBeenCalledOnce();
		const [first, second] = uploadPhoto.mock.calls.map((call) => call[1]);
		expect(second).toBe(first);
		expect(calls[0]?.body).toEqual({
			fileId: first.fileId,
			thumbnailId: first.thumbnailId,
		});
		await waitFor(() =>
			expect(
				within(viewer).queryByRole("button", { name: "Tentar de novo" }),
			).toBeNull(),
		);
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

	it("offers an assistant who did not create the pin Girar but no Apagar", async () => {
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

	it("keeps an unsaved added photo when the person leaves the pin and comes back", async () => {
		reduceImage.mockResolvedValue(reduced);
		uploadPhoto.mockRejectedValue(new Error("offline"));
		open(pinOf(1));
		const user = userEvent.setup({ delay: null });
		const title = { name: /Registro pingando/ };
		await user.click(await screen.findByRole("button", title));
		await user.upload(
			await screen.findByTestId("photo-input"),
			new File(["x"], "a.jpg", { type: "image/jpeg" }),
		);
		expect(await screen.findByAltText("Foto ainda não salva")).toBeVisible();
		await user.click(screen.getByRole("button", { name: "Pins" }));
		await user.click(await screen.findByRole("button", title));
		expect(await screen.findByAltText("Foto ainda não salva")).toBeVisible();
	});

	it("keeps a photo whose save fails after the person left the pin", async () => {
		reduceImage.mockResolvedValue(reduced);
		let fail: (reason: Error) => void = () => {};
		uploadPhoto.mockReturnValue(
			new Promise((_, reject) => {
				fail = reject;
			}),
		);
		open(pinOf(1));
		const user = userEvent.setup({ delay: null });
		const title = { name: /Registro pingando/ };
		await user.click(await screen.findByRole("button", title));
		await user.upload(
			await screen.findByTestId("photo-input"),
			new File(["x"], "a.jpg", { type: "image/jpeg" }),
		);
		await waitFor(() => expect(uploadPhoto).toHaveBeenCalled());
		await user.click(screen.getByRole("button", { name: "Pins" }));
		fail(new Error("offline"));
		await user.click(await screen.findByRole("button", title));
		expect(await screen.findByAltText("Foto ainda não salva")).toBeVisible();
	});

	it("keeps every chosen photo in the row when the first one fails to save", async () => {
		reduceImage.mockResolvedValue(reduced);
		uploadPhoto.mockRejectedValue(new Error("offline"));
		open(pinOf(0));
		const user = userEvent.setup({ delay: null });
		await user.click(
			await screen.findByRole("button", { name: /Registro pingando/ }),
		);
		await user.upload(
			await screen.findByTestId("photo-input"),
			["a", "b"].map(
				(n) => new File(["x"], `${n}.jpg`, { type: "image/jpeg" }),
			),
		);
		await waitFor(() =>
			expect(screen.getAllByAltText("Foto ainda não salva")).toHaveLength(2),
		);
	});

	it("counts an unsaved photo toward the three-photo limit", async () => {
		reduceImage.mockResolvedValue(reduced);
		uploadPhoto.mockRejectedValue(new Error("offline"));
		open(pinOf(2));
		const user = userEvent.setup({ delay: null });
		await user.click(
			await screen.findByRole("button", { name: /Registro pingando/ }),
		);
		await user.upload(
			await screen.findByTestId("photo-input"),
			new File(["x"], "a.jpg", { type: "image/jpeg" }),
		);
		expect(await screen.findByAltText("Foto ainda não salva")).toBeVisible();
		expect(screen.queryByRole("button", { name: "Foto" })).toBeNull();
	});

	it("asks before leaving the viewer with an edit that was not saved", async () => {
		rotateImage.mockResolvedValue(reduced);
		uploadPhoto.mockRejectedValue(new Error("offline"));
		open(pinOf(1));
		const { user, viewer } = await openPhoto(pinOf(1));
		await user.click(within(viewer).getByRole("button", { name: "Girar" }));
		await within(viewer).findByRole("button", { name: "Tentar de novo" });
		await user.click(within(viewer).getByRole("button", { name: "Concluir" }));
		const ask = await screen.findByRole("alertdialog");
		await user.click(within(ask).getByRole("button", { name: "Cancelar" }));
		expect(
			await within(viewer).findByRole("button", { name: "Tentar de novo" }),
		).toBeVisible();
		await user.click(within(viewer).getByRole("button", { name: "Concluir" }));
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Sair sem salvar",
			}),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});
});
