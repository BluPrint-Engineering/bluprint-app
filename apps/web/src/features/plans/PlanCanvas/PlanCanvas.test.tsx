import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlanMarker } from "./geometry";
import { PlanCanvas } from "./PlanCanvas";

const markers: PlanMarker[] = [
	{ id: "p1", number: 1, x: 0.5, y: 0.5, color: "#2563eb" },
	{ id: "p2", number: 2, x: 0.2, y: 0.2, color: "#dc2626", done: true },
];

function renderCanvas(props: Partial<React.ComponentProps<typeof PlanCanvas>>) {
	const view = render(
		<PlanCanvas
			imageUrl="/plan.png"
			imageAlt="Planta do térreo"
			markers={markers}
			{...props}
		/>,
	);
	const image = screen.getByAltText("Planta do térreo");
	vi.spyOn(
		image.parentElement as HTMLElement,
		"getBoundingClientRect",
	).mockReturnValue({
		left: 0,
		top: 0,
		width: 1000,
		height: 1000,
		right: 1000,
		bottom: 1000,
		x: 0,
		y: 0,
		toJSON: () => ({}),
	});
	return { ...view, image };
}

afterEach(() => vi.restoreAllMocks());
describe("PlanCanvas", () => {
	it("reports a tap on empty plan as a fraction of the image", () => {
		const onPlanTap = vi.fn();
		const onMarkerSelect = vi.fn();
		const { image } = renderCanvas({ onPlanTap, onMarkerSelect });
		fireEvent.click(image, { clientX: 800, clientY: 200 });
		expect(onPlanTap).toHaveBeenCalledWith({ x: 0.8, y: 0.2 });
		expect(onMarkerSelect).not.toHaveBeenCalled();
	});

	it("selects the nearest pin instead of reporting a plan tap", () => {
		const onPlanTap = vi.fn();
		const onMarkerSelect = vi.fn();
		const { image } = renderCanvas({ onPlanTap, onMarkerSelect });
		fireEvent.click(image, { clientX: 510, clientY: 480 });
		expect(onMarkerSelect).toHaveBeenCalledWith("p1");
		expect(onPlanTap).not.toHaveBeenCalled();
	});

	it("labels a finished pin and draws a ring only on the selected one", () => {
		renderCanvas({ selectedId: "p1" });
		expect(
			screen.getByRole("img", { name: "Pin 1, selecionado" }),
		).toBeTruthy();
		expect(screen.getByRole("img", { name: "Pin 2, concluído" })).toBeTruthy();
		expect(screen.getAllByTestId("pin-ring")).toHaveLength(1);
	});

	it("offers Aproximar and Afastar, with Afastar off while the whole plan shows", () => {
		renderCanvas({});
		expect(screen.getByRole("button", { name: "Aproximar" })).toBeEnabled();
		expect(screen.getByRole("button", { name: "Afastar" })).toBeDisabled();
	});

	it("still reports a tap when the finger moves 2 px before it lifts", () => {
		const onPlanTap = vi.fn();
		const { image } = renderCanvas({ onPlanTap });
		const at = (x: number, y: number) => ({
			touches: [{ clientX: x, clientY: y }],
		});
		fireEvent.touchStart(image, at(800, 200));
		fireEvent.touchMove(image, at(802, 201));
		fireEvent.touchEnd(image, { touches: [] });
		fireEvent.click(image, { clientX: 802, clientY: 201 });
		expect(onPlanTap).toHaveBeenCalledWith({ x: 0.802, y: 0.201 });
	});
});
