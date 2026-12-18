import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import {
	photoReading,
	REDUCED_BYTES,
	REDUCED_PHOTO,
} from "./profilePhotoReading";
import { json, renderAt, signedIn, stubApi } from "./renderApp";
import { setViewport } from "./viewport";

export { photoReading, REDUCED_BYTES, REDUCED_PHOTO };

export const user = userEvent.setup({ delay: null });

export const SAVED_PHOTO =
	"/api/profile/photo/0199b2c4-7d1e-7a3f-9c2b-5e8f1a6d4c20";
export const UPLOAD_URL = "https://storage.test/profile-photo-uploads/u1";

class LoadingImage extends EventTarget {
	referrerPolicy = "";
	crossOrigin: string | null = null;
	complete = false;
	naturalWidth = 0;
	set src(_value: string) {
		queueMicrotask(() => {
			this.complete = true;
			this.naturalWidth = 512;
			this.dispatchEvent(new Event("load"));
		});
	}
	decode() {
		return Promise.resolve();
	}
}

export function loadImages() {
	vi.stubGlobal("Image", LoadingImage);
}

export interface SentRequest {
	method: string;
	url: string;
	body: unknown;
	contentType: string | null;
	credentials: RequestCredentials | undefined;
}

export type PhotoAnswer = (
	request: SentRequest,
) => Promise<Response> | undefined;

function requestOf(url: URL, init: RequestInit | undefined): SentRequest {
	const body =
		typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
	return {
		method: init?.method ?? "GET",
		url: url.origin === "http://localhost" ? url.pathname : url.href,
		body,
		contentType: new Headers(init?.headers).get("content-type"),
		credentials: init?.credentials,
	};
}

export function openProfileWithPhoto(
	options: {
		viewport?: "phone" | "desktop";
		image?: string | null;
		answer?: PhotoAnswer;
		path?: string;
	} = {},
) {
	setViewport(options.viewport ?? "desktop");
	loadImages();
	const account = {
		...signedIn,
		user: { ...signedIn.user, image: options.image ?? null },
	};
	const sent: SentRequest[] = [];
	const stub = stubApi(account, {
		api: (url, init) => {
			const request = requestOf(url, init);
			if (request.method === "GET") return undefined;
			sent.push(request);
			const custom = options.answer?.(request);
			if (custom) return custom;
			if (request.url === "/api/me/photo-uploads")
				return json({ uploadUrl: UPLOAD_URL });
			if (request.url === UPLOAD_URL)
				return Promise.resolve(new Response(null, { status: 200 }));
			if (request.url !== "/api/me/profile") return undefined;
			const { name, photo } = request.body as { name: string; photo?: string };
			const image =
				photo === "uploaded"
					? SAVED_PHOTO
					: photo === "removed"
						? null
						: account.user.image;
			account.user = { ...account.user, name, image };
			stub.setSession({ ...account });
			return json({ name, image });
		},
	});
	return { ...renderAt(options.path ?? "/profile"), sent };
}

export const photoInput = () =>
	screen.getByTestId<HTMLInputElement>("profile-photo-input");

export const photoCircle = (name: string) =>
	screen.findByRole("button", { name });

export async function chooseFile(
	file = new File(["foto"], "obra.jpg", { type: "image/jpeg" }),
) {
	await screen.findByRole("heading", { name: "Meu perfil" });
	await user.upload(photoInput(), file);
}

export async function loadCrop(width = 1000, height = 600) {
	const editor = await screen.findByRole("dialog", { name: "Ajustar foto" });
	const image = within(editor).getByTestId("crop-area").querySelector("img");
	if (!image) throw new Error("no photo in Ajustar foto");
	Object.defineProperty(image, "naturalWidth", { value: width });
	Object.defineProperty(image, "naturalHeight", { value: height });
	fireEvent.load(image);
	return editor;
}

export async function chooseAndUsePhoto() {
	await chooseFile();
	const editor = await loadCrop();
	await user.click(within(editor).getByRole("button", { name: "Usar foto" }));
}

export function circleImage(circle: HTMLElement) {
	return circle.querySelector("img")?.getAttribute("src");
}
