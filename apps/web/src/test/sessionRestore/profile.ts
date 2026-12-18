import { screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import {
	chooseAndUsePhoto,
	circleImage,
	loadImages,
	REDUCED_PHOTO,
	SAVED_PHOTO,
} from "@/test/profilePhoto";
import { json, signedIn } from "@/test/renderApp";
import { expiringServer, otherAccount } from "@/test/sessionExpiry";
import { SAVE } from "./entries";
import { type Entry, type Page, pick, textField, user } from "./entry";

const UPLOAD_URL = "http://localhost/profile-photo-upload";
const WITH_PHOTO = "Foto de perfil: trocar ou remover";
const WITHOUT_PHOTO = "Adicionar foto";

const field = () => screen.findByRole("textbox", { name: "Nome" });
const save = () => screen.findByRole("button", { name: "Salvar" });

async function leaveProfile() {
	const dirty = !(await save()).hasAttribute("disabled");
	await user.click(await screen.findByRole("link", { name: "Obras" }));
	if (dirty) {
		await user.click(
			await screen.findByRole("button", { name: "Sair sem salvar" }),
		);
	}
	await screen.findByRole("heading", { name: "Obras" });
}

async function sessionName() {
	const trigger = await screen.findByRole("button", { name: /^Conta de / });
	return trigger.getAttribute("aria-label")?.replace(/^Conta de /, "");
}

async function expectCircle(name: string, image: string | undefined) {
	const circle = await screen.findByRole("button", { name });
	await waitFor(() => expect(circleImage(circle)).toBe(image));
}

async function expectSavedPhoto() {
	const own = (await sessionName()) === signedIn.user.name;
	const saved = own ? SAVED_PHOTO : otherAccount.user.image;
	await expectCircle(saved ? WITH_PHOTO : WITHOUT_PHOTO, saved ?? undefined);
}

function sentProfiles() {
	return vi
		.mocked(fetch)
		.mock.calls.filter(([, init]) => init?.method === "PATCH")
		.map(([, init]) => JSON.parse(String(init?.body)));
}

const name = textField("Nome", "Ana Souza", signedIn.user.name);

const common: Pick<
	Entry,
	"submit" | "cancel" | "reenter" | "openedByAddress" | "shows"
> = {
	submit: SAVE,
	cancel: leaveProfile,
	reenter: () => pick(`Conta de ${signedIn.user.name}`, "Meu perfil"),
	openedByAddress: true,
	shows: [],
};

const editProfile: Entry = {
	...common,
	open: async () => {
		await field();
	},
	fill: async () => {
		await name.fill();
		await chooseAndUsePhoto();
	},
	expectTyped: async () => {
		await name.expectTyped();
		await expectCircle(WITH_PHOTO, REDUCED_PHOTO);
	},
	expectCurrent: async () => {
		expect(await field()).toHaveValue(await sessionName());
		await expectCircle(WITHOUT_PHOTO, undefined);
	},
	request: "POST /api/me/photo-uploads",
	writesOnSave: [
		"POST /api/me/photo-uploads",
		"PUT /profile-photo-upload",
		"PATCH /api/me/profile",
	],
};

const removePhoto: Entry = {
	...common,
	open: () => expectCircle(WITH_PHOTO, SAVED_PHOTO),
	fill: () => pick(WITH_PHOTO, "Remover foto"),
	expectTyped: async () => {
		await expectCircle(WITHOUT_PHOTO, undefined);
		expect(await save()).toBeEnabled();
	},
	expectCurrent: async () => {
		await expectSavedPhoto();
		expect(await save()).toBeDisabled();
	},
	afterSave: async () => {
		await screen.findByText("Perfil salvo.");
		expect(sentProfiles().at(-1)).toEqual({
			name: signedIn.user.name,
			photo: "removed",
		});
	},
	request: "PATCH /api/me/profile",
};

export function profilePage(image: string | null = null): Page {
	loadImages();
	const account = { ...signedIn, user: { ...signedIn.user, image } };
	return {
		path: "/profile",
		ready: field,
		inline: [],
		entries: image ? { removePhoto } : { editProfile },
		server: expiringServer(
			(url, init) => {
				if (url.pathname === "/api/me/photo-uploads" && init?.method === "POST")
					return json({ uploadUrl: UPLOAD_URL });
				if (url.href === UPLOAD_URL && init?.method === "PUT")
					return Promise.resolve(new Response(null, { status: 200 }));
				if (url.pathname === "/api/me/profile" && init?.method === "PATCH")
					return json({ name: "Ana Souza", image: null });
				return undefined;
			},
			{ account },
		),
	};
}

export const profileWithPhotoPage = () => profilePage(SAVED_PHOTO);
