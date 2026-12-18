import { screen } from "@testing-library/react";
import { expect } from "vitest";
import { json, signedIn } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { SAVE } from "./entries";
import { type Entry, type Page, pick, textField, user } from "./entry";

const field = () => screen.findByRole("textbox", { name: "Nome" });

async function leaveProfile() {
	const dirty = !(
		await screen.findByRole("button", { name: "Salvar" })
	).hasAttribute("disabled");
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

const rename: Entry = {
	open: async () => {
		await field();
	},
	...textField("Nome", "Ana Souza", signedIn.user.name),
	expectCurrent: async () =>
		expect(await field()).toHaveValue(await sessionName()),
	submit: SAVE,
	cancel: leaveProfile,
	reenter: () => pick(`Conta de ${signedIn.user.name}`, "Meu perfil"),
	openedByAddress: true,
	shows: [],
	request: "PATCH /api/me/profile",
};

export function profilePage(): Page {
	return {
		path: "/profile",
		ready: field,
		inline: [],
		entries: { rename },
		server: expiringServer((url, init) =>
			url.pathname === "/api/me/profile" && init?.method === "PATCH"
				? json({ name: "Ana Souza", image: null })
				: undefined,
		),
	};
}
