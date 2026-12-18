import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PersonAvatar } from "./PersonAvatar";

const PHOTO = "https://files.example/ana.jpg";
const BROKEN = "https://files.example/gone.jpg";

class FakeImage extends EventTarget {
	referrerPolicy = "";
	crossOrigin: string | null = null;
	complete = false;
	naturalWidth = 0;
	set src(value: string) {
		queueMicrotask(() => {
			const broken = value === BROKEN;
			this.complete = true;
			this.naturalWidth = broken ? 0 : 300;
			this.dispatchEvent(new Event(broken ? "error" : "load"));
		});
	}
}

beforeEach(() => vi.stubGlobal("Image", FakeImage));
afterEach(() => vi.unstubAllGlobals());

describe("PersonAvatar", () => {
	it("shows the photo when there is one", async () => {
		const { container } = render(
			<PersonAvatar name="Ana Beatriz Souza" image={PHOTO} />,
		);

		await waitFor(() =>
			expect(container.querySelector("img")).toHaveAttribute("src", PHOTO),
		);
	});

	it("shows the first and last initials without a photo", () => {
		render(<PersonAvatar name="Ana Beatriz Souza" image={null} />);

		expect(screen.getByText("AS")).toBeInTheDocument();
	});

	it("falls back to the initials when the photo fails to load", async () => {
		const { container } = render(
			<PersonAvatar name="Ana Beatriz Souza" image={BROKEN} />,
		);

		expect(await screen.findByText("AS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});

	it("shows the grey person circle for a deleted account", () => {
		const { container } = render(<PersonAvatar name={null} image={PHOTO} />);

		expect(screen.getByTestId("deleted-account")).toHaveClass(
			"rounded-full",
			"bg-secondary",
			"text-muted-foreground",
			"ring-input",
		);
		expect(container.querySelector("img")).toBeNull();
	});

	it("is decorative", () => {
		const { container } = render(<PersonAvatar name="Ana Souza" />);

		expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
	});

	it("defers a lazy photo until the img is in the document, and returns to the initials if it fails (#593)", () => {
		const { container } = render(
			<PersonAvatar name="Ana Beatriz Souza" image={PHOTO} loading="lazy" />,
		);
		const img = container.querySelector("img");

		expect(img).toHaveAttribute("src", PHOTO);
		expect(img).toHaveAttribute("loading", "lazy");
		expect(img).toHaveClass("opacity-0");
		expect(screen.getByText("AS")).toBeInTheDocument();

		if (!img) throw new Error("lazy photo missing");
		fireEvent.load(img);
		expect(img).not.toHaveClass("opacity-0");
		expect(screen.queryByText("AS")).toBeNull();

		fireEvent.error(img);
		expect(screen.getByText("AS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
