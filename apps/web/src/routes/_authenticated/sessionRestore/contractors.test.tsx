import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderAt } from "@/test/renderApp";
import { signInAgain } from "@/test/sessionExpiry";
import {
	describeRestorationRows,
	expectNothingOpen,
} from "@/test/sessionRestore";
import { contractorsPage } from "@/test/sessionRestore/contractors";

describeRestorationRows(import.meta.url);

describe("a Nova empresa whose disciplines met an expired session", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	test("reopens with the name and the disciplines, and sets them on the contractor already created", async () => {
		const user = userEvent.setup({ delay: null });
		let armed = true;
		const page = contractorsPage(false, ({ method }) => {
			if (method === "POST" && armed) {
				armed = false;
				page.server.expireNextWrite();
			}
			return undefined;
		});
		renderAt(page.path);
		await page.ready();
		await user.click(screen.getByRole("button", { name: "Nova empresa" }));
		await user.type(
			await screen.findByRole("textbox", { name: "Nome" }),
			"Hellers Instalações",
		);
		await user.click(screen.getByRole("checkbox", { name: "Hidráulica" }));
		await user.click(screen.getByRole("button", { name: "Salvar" }));
		await screen.findByLabelText("E-mail");

		await signInAgain();
		await page.ready();

		const dialog = within(
			await screen.findByRole("dialog", { name: "Nova empresa" }),
		);
		expect(dialog.getByRole("textbox", { name: "Nome" })).toHaveValue(
			"Hellers Instalações",
		);
		expect(dialog.getByRole("checkbox", { name: "Hidráulica" })).toBeChecked();
		await user.click(dialog.getByRole("button", { name: "Salvar" }));

		await expectNothingOpen(page);
		expect(page.server.writes.map((write) => write.split(" ")[0])).toEqual([
			"POST",
			"PATCH",
			"PATCH",
		]);
		expect(new Set(page.server.writes.slice(1)).size).toBe(1);
		await waitFor(() =>
			expect(
				screen.getAllByRole("button", { name: /^Hellers Instalações/ }),
			).toHaveLength(1),
		);
		expect(
			screen.getByRole("button", { name: /^Hellers Instalações/ }),
		).toHaveTextContent("Hidráulica");
	});
});
