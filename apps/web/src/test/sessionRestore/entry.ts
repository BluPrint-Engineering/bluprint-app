import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect } from "vitest";
import type { expiringServer } from "@/test/sessionExpiry";

export const user = userEvent.setup({ delay: null });

export interface Entry {
	open: () => Promise<void>;
	fill: () => Promise<void>;
	expectTyped: () => Promise<void>;
	expectCurrent: () => Promise<void>;
	submit: () => Promise<void>;
	cancel: () => Promise<void>;
	exit?: () => Promise<void>;
	reenter?: () => Promise<void>;
	afterSave?: () => Promise<void>;
	whileSignedOut?: () => void;
	afterRestore?: () => Promise<void>;
	afterCancel?: () => Promise<void>;
	openedByAddress?: true;
	shows: string[];
	focusAfterCancel?: () => Promise<HTMLElement>;
	focusAfterPlainCancel?: () => Promise<HTMLElement>;
	focusAfterSave?: () => Promise<HTMLElement>;
	writesOnFill?: unknown[];
	request: string;
	writesOnSave?: unknown[];
	staleRestore?: {
		saveElsewhere: () => void;
		expectChangedAlert: () => Promise<void>;
		sentVersions: () => unknown[];
	};
}

export interface Page {
	path: string;
	phone?: true;
	ready: () => Promise<unknown>;
	inline: string[];
	entries: Record<string, Entry>;
	server: ReturnType<typeof expiringServer>;
}

export function openForms(inline: string[]): string[] {
	const dialogs = screen
		.queryAllByRole("dialog", { hidden: true })
		.map((dialog) => {
			const title = dialog.getAttribute("aria-labelledby");
			return (title && document.getElementById(title)?.textContent) ?? "";
		});
	const forms = inline.filter(
		(name) =>
			screen.queryByRole("textbox", { name }) !== null ||
			screen.queryByRole("combobox", { name: new RegExp(`^${name}`) }) !== null,
	);
	return [...dialogs, ...forms];
}

export const byRole = (role: string, name: string) => () =>
	screen.findByRole(role, { name });

export async function pick(menu: string, item: string) {
	await user.click(await screen.findByRole("button", { name: menu }));
	await user.click(await screen.findByRole("menuitem", { name: item }));
}

export const click = (role: string, name: string) => async () => {
	await user.click(await screen.findByRole(role, { name }));
};

export const submitBeside = (field: string, button: string) => async () => {
	const form = (await screen.findByLabelText(field)).closest("form");
	if (!form) throw new Error(`no form around ${field}`);
	await user.click(within(form).getByRole("button", { name: button }));
};

export const pressEscape = async () => {
	await user.keyboard("{Escape}");
};

export function textField(
	name: string,
	typed: string,
	current: string,
	role: "textbox" | "combobox" = "textbox",
): Pick<Entry, "fill" | "expectTyped" | "expectCurrent"> {
	const field = () => screen.findByRole(role, { name });
	return {
		fill: async () => {
			const found = await field();
			await user.clear(found);
			await user.type(found, typed);
		},
		expectTyped: async () => expect(await field()).toHaveValue(typed),
		expectCurrent: async () => expect(await field()).toHaveValue(current),
	};
}
