import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { HelpTip } from "./HelpTip";

const FIRST = "Só o admin e o gerente da obra mudam a equipe.";
const SECOND = "O admin da construtora vê todas as obras.";

describe("TextLines (#596)", () => {
	it("puts each sentence of a help text on its own line and still reads them as one text", async () => {
		const user = userEvent.setup();
		render(
			<HelpTip section="Equipe" title={<h2>Equipe</h2>}>
				{`${FIRST}\n${SECOND}`}
			</HelpTip>,
		);

		await user.click(screen.getByRole("button", { name: "Ajuda: Equipe" }));

		const text = screen.getByText(`${FIRST} ${SECOND}`);
		const [first, space, lineBreak, second] = text.childNodes;
		expect(first?.textContent).toBe(FIRST);
		expect(space?.textContent).toBe(" ");
		expect(lineBreak).toHaveAttribute("aria-hidden", "true");
		expect(lineBreak).toHaveClass("block");
		expect(lineBreak?.textContent).toBe("");
		expect(second?.textContent).toBe(SECOND);
	});
});
