import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PhotoCrop } from "./PhotoCrop";

const HOLE_PIXELS = 200;

function setup(width: number, height: number) {
	const onChange = vi.fn();
	render(<PhotoCrop src="blob:site-photo" onChange={onChange} />);
	const area = screen.getByTestId("crop-area");
	screen.getByTestId("crop-hole").getBoundingClientRect = () =>
		({ width: HOLE_PIXELS, height: HOLE_PIXELS }) as DOMRect;
	const image = area.querySelector("img") as HTMLImageElement;
	Object.defineProperty(image, "naturalWidth", { value: width });
	Object.defineProperty(image, "naturalHeight", { value: height });
	fireEvent.load(image);
	return {
		onChange,
		area,
		slider: screen.getByRole("slider", { name: "Aproximar" }),
	};
}

const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0];

function drag(area: HTMLElement, dx: number, dy: number) {
	fireEvent.pointerDown(area, { pointerId: 1, clientX: 100, clientY: 100 });
	fireEvent.pointerMove(area, {
		pointerId: 1,
		clientX: 100 + dx,
		clientY: 100 + dy,
	});
	fireEvent.pointerUp(area, { pointerId: 1 });
}

beforeEach(() => vi.clearAllMocks());

describe("PhotoCrop", () => {
	it("P4: starts with the largest centred square and says how to position", () => {
		const { onChange } = setup(1000, 600);

		expect(last(onChange)).toEqual({ x: 200, y: 0, size: 600 });
		expect(screen.getByText("Arraste para posicionar")).toBeInTheDocument();
	});

	it("P4b: dragging moves the square opposite to the finger", () => {
		const { area, onChange } = setup(1000, 600);

		drag(area, 20, 0);

		// 20 screen px over a 200px hole is 10% of the 600px square: 60 image px.
		expect(last(onChange)).toEqual({ x: 140, y: 0, size: 600 });
	});

	it("never drags the square outside the image", () => {
		const { area, onChange } = setup(1000, 600);

		drag(area, 10000, 10000);
		expect(last(onChange)).toEqual({ x: 0, y: 0, size: 600 });

		drag(area, -10000, -10000);
		expect(last(onChange)).toEqual({ x: 400, y: 0, size: 600 });
	});

	it("zooming in shrinks the square around its centre", () => {
		const { slider, onChange } = setup(1000, 600);

		slider.focus();
		fireEvent.keyDown(slider, { key: "End" });

		expect(last(onChange)).toEqual({ x: 400, y: 200, size: 200 });
	});

	it("never zooms out past the image's shorter side", () => {
		const { slider, onChange } = setup(1000, 600);

		slider.focus();
		fireEvent.keyDown(slider, { key: "Home" });

		expect(last(onChange)).toEqual({ x: 200, y: 0, size: 600 });
	});

	it("answers the arrow keys", async () => {
		const user = userEvent.setup();
		const { slider, onChange } = setup(1000, 600);

		slider.focus();
		await user.keyboard("{ArrowRight}");

		expect(last(onChange).size).toBeCloseTo(600 / 1.1, 5);
	});

	it("keeps the zoomed square inside the image after a pan to the edge", () => {
		const { area, slider, onChange } = setup(1000, 600);

		slider.focus();
		fireEvent.keyDown(slider, { key: "End" });
		drag(area, -100000, 100000);

		expect(last(onChange)).toEqual({ x: 800, y: 0, size: 200 });
	});

	it("measures a drag from where it began when moves arrive before a redraw", () => {
		const { area, onChange } = setup(1000, 600);

		fireEvent.pointerDown(area, { pointerId: 1, clientX: 100, clientY: 100 });
		act(() => {
			fireEvent.pointerMove(area, { pointerId: 1, clientX: 110, clientY: 100 });
			fireEvent.pointerMove(area, { pointerId: 1, clientX: 120, clientY: 100 });
		});

		expect(last(onChange)).toEqual({ x: 140, y: 0, size: 600 });
	});

	it("shows the hint until the first drag, then hides it", () => {
		const { area } = setup(1000, 600);
		const hint = screen.getByText("Arraste para posicionar");

		expect(hint).toHaveAttribute("data-hidden", "false");
		fireEvent.pointerDown(area, { pointerId: 1, clientX: 100, clientY: 100 });
		expect(hint).toHaveAttribute("data-hidden", "true");
	});
});
