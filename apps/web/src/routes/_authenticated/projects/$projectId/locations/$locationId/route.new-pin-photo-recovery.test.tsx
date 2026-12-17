import { type CreatePin, FILE_NOT_READY } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rememberFailedSubmission } from "@/features/auth/sessionDraft";
import { uuidV7 } from "@/lib/uuidV7";
import { OBRA, pathOf } from "@/test/locationPage";
import {
	attachPhoto,
	fakePhotoReduction,
	fillOnGeral,
	pinForm,
	savePin,
} from "@/test/newPinForm";
import { pinServer } from "@/test/pinServer";
import {
	geral,
	kitchen,
	openPlanScreen,
	type PinItem,
	plumbing,
	tapPlan,
	unit,
} from "@/test/planPins";
import { problem, signedIn } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const reduce = vi.hoisted(() => vi.fn());
vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage: reduce,
}));

const warning = "Uma foto não chegou ao servidor. Tire de novo.";
const title = "Registro pingando";
const path = `${pathOf(unit.id)}?plan=${geral.id}`;

beforeEach(() => fakePhotoReduction(reduce));
afterEach(() => {
	localStorage.clear();
	resetStubsAndToasts();
	vi.restoreAllMocks();
});

function open() {
	const pins: PinItem[] = [];
	const server = pinServer(pins);
	const refusals: string[][] = [];
	openPlanScreen(
		{
			plans: [geral],
			pins,
			writes: (url, init) => {
				if (
					url.pathname === `/api/projects/${OBRA.id}/pins` &&
					init?.method === "POST"
				) {
					const ids = refusals.shift();
					if (ids) server.answerNext(problem(409, FILE_NOT_READY, { ids }));
				}
				return server.handler(url, init);
			},
		},
		path,
	);
	return { server, refusals };
}

function restore(count: number) {
	const photos = Array.from({ length: count }, () => ({
		id: uuidV7(),
		fileId: uuidV7(),
		thumbnailId: uuidV7(),
	}));
	const draft = {
		id: uuidV7(),
		planId: geral.id,
		disciplineId: plumbing.id,
		roomId: kitchen.id,
		title,
		description: "Descrição da vistoria",
		x: 0.25,
		y: 0.5,
		photos,
	} satisfies CreatePin;
	rememberFailedSubmission({
		accountId: signedIn.user.id,
		path,
		kind: "create-pin",
		variables: draft,
	});
	return draft;
}

async function filledDraft() {
	await tapPlan(geral.name, 0.25, 0.5);
	await pinForm();
	await fillOnGeral();
}

function filePair(ids: readonly string[]) {
	const [photo, thumbnail] = ids;
	if (!photo || !thumbnail) throw new Error("Expected confirmed image files");
	return { photo, thumbnail };
}

describe("Pin novo after the API has cleaned up uploaded photos", () => {
	it("reuploads only the named files and saves the same pin on the same click", async () => {
		const { server, refusals } = open();
		await filledDraft();
		await waitFor(() => expect(server.confirmed).toHaveLength(2));
		await attachPhoto();
		await waitFor(() => expect(server.confirmed).toHaveLength(4));
		const { photo, thumbnail } = filePair(server.confirmed);
		refusals.push([photo], [thumbnail]);

		await savePin();

		expect(await screen.findByText(/^Pin \d+ salvo\.$/)).toBeVisible();
		expect(server.confirmed.slice(4)).toEqual([photo, thumbnail]);
		expect(server.sent).toHaveLength(3);
		expect(server.sent.slice(1)).toEqual([server.sent[0], server.sent[0]]);
		expect(server.stored.size).toBe(1);
	});

	it("drops only the refused restored photo and lets the user save the rest", async () => {
		const draft = restore(2);
		const [missing, kept] = draft.photos;
		if (!missing || !kept) throw new Error("Expected two restored photos");
		const { server, refusals } = open();
		await pinForm();
		refusals.push([missing.fileId]);

		await savePin();

		expect(await screen.findByRole("alert")).toHaveTextContent(warning);
		expect(screen.getByRole("img", { name: "Foto 1" })).toHaveAttribute(
			"src",
			`/api/files/${kept.thumbnailId}`,
		);
		expect(screen.getByText("1 de 3")).toBeVisible();
		expect(screen.getByLabelText("Título")).toHaveValue(title);
		expect(screen.getByLabelText(/Descrição/)).toHaveValue(draft.description);
		expect(server.sent).toHaveLength(1);
		expect(server.stored.size).toBe(0);
		await savePin();
		expect(await screen.findByText(/^Pin \d+ salvo\.$/)).toBeVisible();
		expect(server.sent[1]).toMatchObject({ id: draft.id, photos: [kept] });
		expect(server.uploads).toEqual([]);
	});

	it("still requires a photo after dropping the only restored photo", async () => {
		const draft = restore(1);
		const [missing] = draft.photos;
		if (!missing) throw new Error("Expected a restored photo");
		const { server, refusals } = open();
		await pinForm();
		refusals.push([missing.thumbnailId]);
		await savePin();
		expect(await screen.findByText(warning)).toBeVisible();
		expect(screen.getByText("0 de 3")).toBeVisible();
		await savePin();
		expect(await screen.findByText("Adicione uma foto ao pin.")).toBeVisible();
		expect(server.sent).toHaveLength(1);
		expect(server.stored.size).toBe(0);
	});

	it("stops if the API refuses the same file after reuploading it", async () => {
		const { server, refusals } = open();
		await filledDraft();
		await waitFor(() => expect(server.confirmed).toHaveLength(2));
		const { photo } = filePair(server.confirmed);
		refusals.push([photo], [photo]);

		await savePin();

		expect(
			await screen.findByText(
				"Uma foto não pôde ser recuperada. Remova a foto e tire de novo.",
			),
		).toBeVisible();
		expect(server.sent).toHaveLength(2);
		expect(server.confirmed.slice(2)).toEqual([photo]);
		expect(screen.getByText("1 de 3")).toBeVisible();
	});
});
