import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PhotoCircle } from "./PhotoCircle";

const PHOTO = "https://files.example/ana.jpg";

function setup(image: string | null) {
	const onClick = vi.fn();
	render(
		<PhotoCircle name="Ana Beatriz Souza" image={image} onClick={onClick} />,
	);
	return { onClick, button: screen.getByRole("button") };
}

describe("PhotoCircle", () => {
	it("P1: without a photo shows the initials and the camera badge", () => {
		const { button } = setup(null);

		expect(button).toHaveAccessibleName("Adicionar foto");
		expect(screen.getByText("AS")).toBeInTheDocument();
		expect(screen.getByTestId("photo-badge")).toHaveAttribute(
			"data-kind",
			"camera",
		);
		expect(button).toHaveAttribute("data-active", "false");
	});

	it("P2: hovering without a photo writes Adicionar foto", async () => {
		const { button } = setup(null);

		await userEvent.hover(button);

		expect(button).toHaveAttribute("data-active", "true");
		expect(
			screen.getByText("Adicionar foto", { selector: "span" }),
		).toBeInTheDocument();
	});

	it("F1: with a photo shows the three-dots badge and a name that offers both actions", () => {
		const { button } = setup(PHOTO);

		expect(button).toHaveAccessibleName("Foto de perfil: trocar ou remover");
		expect(screen.getByTestId("photo-badge")).toHaveAttribute(
			"data-kind",
			"menu",
		);
	});

	it("F2: focusing with a photo writes Trocar ou remover", async () => {
		const user = userEvent.setup();
		const { button } = setup(PHOTO);

		await user.tab();

		expect(button).toHaveFocus();
		expect(button).toHaveAttribute("data-active", "true");
		expect(screen.getByText("Trocar ou remover")).toBeInTheDocument();
	});

	it("darkens while pressed and clears on release", () => {
		const { button } = setup(null);

		fireEvent.pointerDown(button);
		expect(button).toHaveAttribute("data-active", "true");

		fireEvent.pointerUp(button);
		expect(button).toHaveAttribute("data-active", "false");
	});

	it("calls the action on click", async () => {
		const { button, onClick } = setup(null);

		await userEvent.click(button);

		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it("does not darken for a focus that is not keyboard focus, as after a click", () => {
		const { button } = setup(PHOTO);
		vi.spyOn(button, "matches").mockReturnValue(false);

		fireEvent.focus(button);

		expect(button).toHaveAttribute("data-active", "false");
	});
});
