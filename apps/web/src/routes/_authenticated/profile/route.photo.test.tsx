import {
	cleanup,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ImageUnreadableError } from "@/features/files/reduceImage";
import {
	nameField,
	SAVE_FAILED,
	saveButton,
	typeName,
} from "@/test/profileApi";
import {
	chooseAndUsePhoto,
	chooseFile,
	circleImage,
	loadCrop,
	openProfileWithPhoto,
	type PhotoAnswer,
	photoCircle,
	photoInput,
	photoReading,
	REDUCED_BYTES,
	REDUCED_PHOTO,
	SAVED_PHOTO,
	UPLOAD_URL,
	user,
} from "@/test/profilePhoto";
import { problem, signedIn } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

vi.mock("@/features/account/photo/reduceProfilePhoto", async (original) => ({
	...(await original<
		typeof import("@/features/account/photo/reduceProfilePhoto")
	>()),
	...(await import("@/test/profilePhotoReading")).photoReading,
}));

const VAUL_IGNORES_DRAGS_AFTER_OPENING_MS = 500;
const WITH_PHOTO = "Foto de perfil: trocar ou remover";
const WITHOUT_PHOTO = "Adicionar foto";
const NAME = signedIn.user.name;
const header = () => screen.findByRole("button", { name: `Conta de ${NAME}` });

async function openOptions() {
	await user.click(await photoCircle(WITH_PHOTO));
	return screen.findByRole("menu");
}

async function removePhoto() {
	const menu = await openOptions();
	await user.click(
		within(menu).getByRole("menuitem", { name: "Remover foto" }),
	);
}

describe("#590: the profile photo in Meu perfil", () => {
	afterEach(async () => {
		cleanup();
		await waitFor(() =>
			expect(document.body).not.toHaveStyle("pointer-events: none"),
		);
		resetStubsAndToasts();
		vi.clearAllMocks();
		vi.useRealTimers();
	});

	test.each(["phone", "desktop"] as const)(
		"P2 on %s: without a photo, a tap on the circle above the form opens the device's own image picker",
		async (viewport) => {
			openProfileWithPhoto({ viewport });
			const circle = await photoCircle(WITHOUT_PHOTO);
			const picker = vi.spyOn(photoInput(), "click");

			await user.click(circle);

			expect(picker).toHaveBeenCalledOnce();
			expect(photoInput()).toHaveAttribute("accept", "image/*");
			expect(
				circle.compareDocumentPosition(await nameField()) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy();
		},
	);

	test.each([
		["phone", "drawer-content"],
		["desktop", "dialog-content"],
	] as const)(
		"P4 on %s: a chosen photo opens Ajustar foto with the hint, Aproximar, Cancelar and Usar foto",
		async (viewport, slot) => {
			openProfileWithPhoto({ viewport });
			const file = new File(["foto"], "obra.jpg", { type: "image/jpeg" });

			await chooseFile(file);
			const editor = await loadCrop();

			expect(photoReading.openProfilePhoto).toHaveBeenCalledWith(file);
			expect(editor).toHaveAttribute("data-slot", slot);
			expect(within(editor).getByText("Arraste para posicionar")).toBeVisible();
			expect(
				within(editor).getByRole("slider", { name: "Aproximar" }),
			).toBeInTheDocument();
			expect(
				within(editor).getByRole("button", { name: "Cancelar" }),
			).toBeEnabled();
			expect(
				within(editor).getByRole("button", { name: "Usar foto" }),
			).toBeEnabled();
		},
	);

	test("Cancelar closes Ajustar foto and leaves the profile as it was", async () => {
		const { sent } = openProfileWithPhoto();
		await chooseFile();
		const editor = await loadCrop();

		await user.click(within(editor).getByRole("button", { name: "Cancelar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(await photoCircle(WITHOUT_PHOTO)).toBeInTheDocument();
		expect(await saveButton()).toBeDisabled();
		expect(sent).toEqual([]);
	});

	test("P4b: Usar foto cuts the square the person dragged into the hole", async () => {
		openProfileWithPhoto();
		await chooseFile();
		const editor = await loadCrop(1000, 600);
		within(editor).getByTestId("crop-hole").getBoundingClientRect = () =>
			({ width: 200, height: 200 }) as DOMRect;
		const area = within(editor).getByTestId("crop-area");
		fireEvent.pointerDown(area, { pointerId: 1, clientX: 100, clientY: 100 });
		fireEvent.pointerMove(area, { pointerId: 1, clientX: 120, clientY: 100 });
		fireEvent.pointerUp(area, { pointerId: 1 });

		await user.click(within(editor).getByRole("button", { name: "Usar foto" }));

		const opened = await photoReading.openProfilePhoto.mock.results[0]?.value;
		expect(photoReading.reduceProfilePhoto).toHaveBeenCalledWith(
			opened.source,
			{ x: 140, y: 0, size: 600 },
		);
	});

	test("P4b on phone: an up-and-down drag on the photo moves the photo and leaves the sheet open", async () => {
		openProfileWithPhoto({ viewport: "phone" });
		await chooseFile();
		const editor = await loadCrop(600, 1000);
		within(editor).getByTestId("crop-hole").getBoundingClientRect = () =>
			({ width: 200, height: 200 }) as DOMRect;
		vi.setSystemTime(Date.now() + 2 * VAUL_IGNORES_DRAGS_AFTER_OPENING_MS);
		const area = within(editor).getByTestId("crop-area");
		fireEvent.pointerDown(area, { pointerId: 1, clientX: 100, clientY: 100 });
		fireEvent.pointerMove(area, { pointerId: 1, clientX: 100, clientY: 160 });
		fireEvent.pointerUp(area, { pointerId: 1 });

		expect(editor.style.transform).toBe("");
		await user.click(within(editor).getByRole("button", { name: "Usar foto" }));

		const opened = await photoReading.openProfilePhoto.mock.results[0]?.value;
		expect(photoReading.reduceProfilePhoto).toHaveBeenCalledWith(
			opened.source,
			{ x: 0, y: 20, size: 600 },
		);
	});

	test("P5: after Usar foto the circle shows the new photo, still unsaved, and Salvar turns on", async () => {
		const { sent } = openProfileWithPhoto();
		expect(await saveButton()).toBeDisabled();

		await chooseAndUsePhoto();

		const circle = await photoCircle(WITH_PHOTO);
		await waitFor(() => expect(circleImage(circle)).toBe(REDUCED_PHOTO));
		expect(await saveButton()).toBeEnabled();
		expect(sent).toEqual([]);
	});

	test("with a new photo, Salvar asks for the upload link, sends the JPEG to storage, then saves the photo as uploaded", async () => {
		const { sent } = openProfileWithPhoto();
		await chooseAndUsePhoto();

		await user.click(await saveButton());

		await screen.findByText("Perfil salvo.");
		expect(sent.map(({ method, url }) => `${method} ${url}`)).toEqual([
			"POST /api/me/photo-uploads",
			`PUT ${UPLOAD_URL}`,
			"PATCH /api/me/profile",
		]);
		const [, put, patch] = sent;
		expect(put?.contentType).toBe("image/jpeg");
		expect(put?.credentials).toBe("omit");
		const stored = put?.body;
		if (!(stored instanceof Blob)) throw new Error("the PUT sent no file");
		const body = await stored.arrayBuffer();
		expect(new Uint8Array(body)).toEqual(REDUCED_BYTES);
		expect(patch?.body).toEqual({ name: NAME, photo: "uploaded" });
	});

	test("P9: once saved, Perfil salvo. shows and the saved photo is in the circle and on top at once", async () => {
		openProfileWithPhoto();
		await chooseAndUsePhoto();

		await user.click(await saveButton());

		expect(await screen.findByText("Perfil salvo.")).toBeInTheDocument();
		const top = await header();
		await waitFor(() => expect(circleImage(top)).toBe(SAVED_PHOTO));
		const circle = await photoCircle(WITH_PHOTO);
		await waitFor(() => expect(circleImage(circle)).toBe(SAVED_PHOTO));
		expect(await saveButton()).toBeDisabled();
	});

	test("F1: the saved photo of the account shows in the circle", async () => {
		openProfileWithPhoto({ image: SAVED_PHOTO });

		const circle = await photoCircle(WITH_PHOTO);

		await waitFor(() => expect(circleImage(circle)).toBe(SAVED_PHOTO));
		expect(await saveButton()).toBeDisabled();
	});

	test.each([
		["phone", "drawer-body"],
		["desktop", "dropdown-menu-content"],
	] as const)(
		"F3 on %s: a tap on the photo offers Trocar foto, which opens the picker, and Remover foto",
		async (viewport, slot) => {
			openProfileWithPhoto({ viewport, image: SAVED_PHOTO });

			const menu = await openOptions();

			expect(menu).toHaveAttribute("data-slot", slot);
			expect(
				within(menu)
					.getAllByRole("menuitem")
					.map((item) => item.textContent),
			).toEqual(["Trocar foto", "Remover foto"]);
			const picker = vi.spyOn(photoInput(), "click");
			await user.click(
				within(menu).getByRole("menuitem", { name: "Trocar foto" }),
			);
			expect(picker).toHaveBeenCalledOnce();
		},
	);

	test.each(["phone", "desktop"] as const)(
		"F4 on %s: Remover foto brings the initials back and turns Salvar on, saving nothing yet",
		async (viewport) => {
			const { sent } = openProfileWithPhoto({ viewport, image: SAVED_PHOTO });

			await removePhoto();

			const circle = await photoCircle(WITHOUT_PHOTO);
			expect(within(circle).getByText("AR")).toBeInTheDocument();
			expect(circleImage(circle)).toBeUndefined();
			expect(await saveButton()).toBeEnabled();
			expect(sent).toEqual([]);
		},
	);

	test("a removed photo saves with a single PATCH whose photo is removed, and the top shows the initials", async () => {
		const { sent } = openProfileWithPhoto({ image: SAVED_PHOTO });
		await waitFor(async () =>
			expect(circleImage(await header())).toBe(SAVED_PHOTO),
		);
		await removePhoto();

		await user.click(await saveButton());

		await screen.findByText("Perfil salvo.");
		expect(sent.map(({ method, url, body }) => [method, url, body])).toEqual([
			["PATCH", "/api/me/profile", { name: NAME, photo: "removed" }],
		]);
		await waitFor(async () =>
			expect(circleImage(await header())).toBeUndefined(),
		);
	});

	test("a name change alone saves only the name", async () => {
		const { sent } = openProfileWithPhoto({ image: SAVED_PHOTO });
		await typeName("Ana Souza");

		await user.click(await saveButton());

		await screen.findByText("Perfil salvo.");
		expect(sent.map(({ url, body }) => [url, body])).toEqual([
			["/api/me/profile", { name: "Ana Souza" }],
		]);
	});

	function heldSave() {
		let release: (image: string | null) => void = () => {};
		const answered = new Promise<Response>((resolve) => {
			release = (image) =>
				resolve(new Response(JSON.stringify({ name: "Ana Souza", image })));
		});
		const answer: PhotoAnswer = (request) =>
			request.method === "PATCH" ? answered : undefined;
		return { answer, release: (image: string | null) => release(image) };
	}

	test.each(["phone", "desktop"] as const)(
		"while Salvar is in flight on %s, a tap on the photo opens nothing and Perfil salvo. still shows",
		async (viewport) => {
			const save = heldSave();
			openProfileWithPhoto({
				viewport,
				image: SAVED_PHOTO,
				answer: save.answer,
			});
			await typeName("Ana Souza");
			await user.click(await saveButton());

			await user.click(await photoCircle(WITH_PHOTO));

			expect(screen.queryByRole("menu")).toBeNull();
			save.release(SAVED_PHOTO);
			expect(await screen.findByText("Perfil salvo.")).toBeInTheDocument();
		},
	);

	test("while a removed photo is saving, a tap on the circle does not open the picker", async () => {
		const save = heldSave();
		openProfileWithPhoto({ image: SAVED_PHOTO, answer: save.answer });
		await removePhoto();
		await user.click(await saveButton());
		const picker = vi.spyOn(photoInput(), "click");

		await user.click(await photoCircle(WITHOUT_PHOTO));

		expect(picker).not.toHaveBeenCalled();
		save.release(null);
		expect(await screen.findByText("Perfil salvo.")).toBeInTheDocument();
	});

	const failures: [string, PhotoAnswer][] = [
		[
			"the upload link fails",
			(request) =>
				request.url === "/api/me/photo-uploads"
					? problem(500, "INTERNAL_ERROR")
					: undefined,
		],
		[
			"storage refuses the PUT",
			(request) =>
				request.method === "PUT"
					? Promise.resolve(new Response(null, { status: 403 }))
					: undefined,
		],
		[
			"the save answers 409 PHOTO_NOT_UPLOADED",
			(request) =>
				request.method === "PATCH"
					? problem(409, "PHOTO_NOT_UPLOADED")
					: undefined,
		],
		[
			"the save answers 400 PHOTO_INVALID",
			(request) =>
				request.method === "PATCH" ? problem(400, "PHOTO_INVALID") : undefined,
		],
	];

	test.each(failures)(
		"P8: when %s, the failure shows, the saved photo stays and the chosen one is kept for another try",
		async (_name, failure) => {
			let failing = true;
			const { sent } = openProfileWithPhoto({
				answer: (request) => (failing ? failure(request) : undefined),
			});
			await chooseAndUsePhoto();

			await user.click(await saveButton());

			expect(await screen.findByRole("alert")).toHaveTextContent(SAVE_FAILED);
			expect(circleImage(await photoCircle(WITH_PHOTO))).toBe(REDUCED_PHOTO);
			expect(circleImage(await header())).toBeUndefined();
			expect(screen.queryByText("Perfil salvo.")).not.toBeInTheDocument();

			failing = false;
			await user.click(await saveButton());

			expect(await screen.findByText("Perfil salvo.")).toBeInTheDocument();
			expect(sent.at(-1)?.body).toEqual({ name: NAME, photo: "uploaded" });
		},
	);

	test("a file the browser cannot open as an image says so and leaves the profile as it was", async () => {
		photoReading.openProfilePhoto.mockRejectedValueOnce(
			new ImageUnreadableError(),
		);
		openProfileWithPhoto();

		await chooseFile(
			new File(["ftypheic"], "obra.heic", { type: "image/heic" }),
		);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível abrir essa foto. Escolha outra.",
		);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(await photoCircle(WITHOUT_PHOTO)).toBeInTheDocument();
		expect(await saveButton()).toBeDisabled();
	});

	test("M1: the account menu shows the saved photo on top and in its card", async () => {
		openProfileWithPhoto({ image: SAVED_PHOTO, path: "/projects" });
		const top = await header();
		await waitFor(() => expect(circleImage(top)).toBe(SAVED_PHOTO));

		await user.click(top);

		const menu = await screen.findByRole("menu");
		await waitFor(() => expect(circleImage(menu)).toBe(SAVED_PHOTO));
	});

	test.each([
		["chosen", null, chooseAndUsePhoto],
		["removed", SAVED_PHOTO, removePhoto],
	] as const)(
		"leaving with a %s photo not saved asks Sair sem salvar?",
		async (_change, image, change) => {
			openProfileWithPhoto({ image });
			await change();

			await user.click(await screen.findByRole("link", { name: "Obras" }));

			expect(await screen.findByText("Sair sem salvar?")).toBeInTheDocument();
		},
	);
});
