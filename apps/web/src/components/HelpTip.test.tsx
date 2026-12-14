import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { HelpTip } from "./HelpTip";

const HELP = "Depois da entrega, a obra fica fechada e não pode ser reaberta.";

function renderTip() {
	render(
		<HelpTip section="Status da obra" title={<h3>Status da obra</h3>}>
			{HELP}
		</HelpTip>,
	);
	return screen.getByRole("button", { name: "Ajuda: Status da obra" });
}

describe("HelpTip", () => {
	it("starts closed and names the button after its section", () => {
		const button = renderTip();

		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText(HELP)).not.toBeInTheDocument();
	});

	it("opens and closes on click, pointing aria-controls at the panel", async () => {
		const user = userEvent.setup();
		const button = renderTip();

		await user.click(button);
		expect(button).toHaveAttribute("aria-expanded", "true");
		expect(
			document.getElementById(button.getAttribute("aria-controls") ?? ""),
		).toHaveTextContent(HELP);

		await user.click(button);
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText(HELP)).not.toBeInTheDocument();
	});

	it("opens and closes with Enter and Space from the keyboard", async () => {
		const user = userEvent.setup();
		const button = renderTip();

		await user.tab();
		expect(button).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(button).toHaveAttribute("aria-expanded", "true");
		await user.keyboard(" ");
		expect(button).toHaveAttribute("aria-expanded", "false");
	});

	it("leaves the panel open when an Escape was already handled", async () => {
		const user = userEvent.setup();
		const button = renderTip();
		const handled = (event: KeyboardEvent) => event.preventDefault();
		window.addEventListener("keydown", handled, { capture: true });

		try {
			await user.click(button);
			await user.keyboard("{Escape}");
			expect(button).toHaveAttribute("aria-expanded", "true");
		} finally {
			window.removeEventListener("keydown", handled, { capture: true });
		}
	});

	it("closes on Escape and returns focus to the button even when focus left it", async () => {
		const user = userEvent.setup();
		const button = renderTip();

		await user.click(button);
		button.blur();
		expect(document.body).toHaveFocus();

		await user.keyboard("{Escape}");
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(button).toHaveFocus();
	});
});
