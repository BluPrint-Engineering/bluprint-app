import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { START_CROP } from "@/features/files/crop/cropCorners";
import { CropFrame } from "./CropFrame";

function mountOnA400By200Photo(onChange: (rect: unknown) => void) {
	const { container } = render(
		<div>
			<CropFrame rect={START_CROP} onChange={onChange} />
		</div>,
	);
	const frame = container.firstElementChild?.firstElementChild as HTMLElement;
	vi.spyOn(frame, "getBoundingClientRect").mockReturnValue({
		x: 0,
		y: 0,
		left: 0,
		top: 0,
		right: 400,
		bottom: 200,
		width: 400,
		height: 200,
		toJSON: () => ({}),
	});
}

const corner = (name: RegExp) => screen.getByRole("button", { name });

afterEach(() => vi.restoreAllMocks());

describe("CropFrame (#600)", () => {
	it("drags the bottom-right corner by a fraction of the photo and keeps the opposite corner", () => {
		const onChange = vi.fn();
		mountOnA400By200Photo(onChange);
		fireEvent.pointerDown(corner(/inferior direito/), {
			pointerId: 1,
			isPrimary: true,
			button: 0,
			clientX: 360,
			clientY: 180,
		});
		fireEvent.pointerMove(window, {
			pointerId: 1,
			clientX: 320,
			clientY: 160,
		});
		const [rect] = onChange.mock.lastCall as [
			{ x: number; y: number; width: number; height: number },
		];
		expect(rect.x).toBeCloseTo(0.1);
		expect(rect.y).toBeCloseTo(0.1);
		expect(rect.width).toBeCloseTo(0.7);
		expect(rect.height).toBeCloseTo(0.7);
	});

	it("puts a named, touch-sized handle on each of the four corners", () => {
		mountOnA400By200Photo(vi.fn());
		for (const name of [
			/superior esquerdo/,
			/superior direito/,
			/inferior direito/,
			/inferior esquerdo/,
		]) {
			expect(corner(name)).toHaveClass("size-11");
		}
	});
});
