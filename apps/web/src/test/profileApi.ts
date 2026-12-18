import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { json, renderAt, signedIn, stubApi } from "./renderApp";
import { setViewport } from "./viewport";

export const user = userEvent.setup({ delay: null });

export const SAVE_FAILED =
	"Não foi possível salvar. Confira sua conexão e tente de novo.";

export type ProfileWrite = (name: string) => Promise<Response> | undefined;

export function openProfile(
	path = "/profile",
	options: {
		viewport?: "phone" | "desktop";
		write?: ProfileWrite;
	} = {},
) {
	setViewport(options.viewport ?? "desktop");
	const sent: string[] = [];
	const stub = stubApi(signedIn, {
		api: (url, init) => {
			if (url.pathname !== "/api/me/profile" || init?.method !== "PATCH")
				return undefined;
			const { name } = JSON.parse(String(init.body)) as { name: string };
			sent.push(name);
			const custom = options.write?.(name);
			if (custom) return custom;
			stub.setSession({ ...signedIn, user: { ...signedIn.user, name } });
			return json({ name, image: null });
		},
	});
	return { ...renderAt(path), ...stub, sent };
}

export const nameField = () => screen.findByRole("textbox", { name: "Nome" });
export const saveButton = () => screen.findByRole("button", { name: "Salvar" });

export async function typeName(value: string) {
	const field = await nameField();
	await user.clear(field);
	await user.type(field, value);
}

export const failure = () => Promise.reject(new TypeError("Failed to fetch"));

export function neverAnswers() {
	return vi.fn(() => new Promise<Response>(() => {}))();
}
