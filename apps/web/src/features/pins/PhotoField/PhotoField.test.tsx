import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageUnreadableError } from "@/features/files/reduceImage";
import { PhotoField, type PinPhoto } from "./PhotoField";

const reduce = vi.hoisted(() => vi.fn());
vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage: reduce,
}));

function Harness() {
	const [photos, setPhotos] = useState<PinPhoto[]>([]);
	return <PhotoField value={photos} onChange={setPhotos} />;
}

function jpeg(name: string) {
	return new File(["x"], name, { type: "image/jpeg" });
}

beforeEach(() => {
	URL.createObjectURL = vi.fn(() => "blob:thumb");
	URL.revokeObjectURL = vi.fn();
	reduce.mockImplementation(async () => ({
		photo: new Blob(["p"]),
		thumbnail: new Blob(["t"]),
		width: 2048,
		height: 1536,
	}));
});

afterEach(() => vi.clearAllMocks());

async function choose(files: File[]) {
	await userEvent.upload(screen.getByTestId("photo-input"), files);
}

describe("PhotoField", () => {
	it("shows a thumbnail per chosen photo and the count", async () => {
		render(<Harness />);
		await choose([jpeg("a.jpg"), jpeg("b.jpg")]);
		const thumbnails = await screen.findAllByRole("img");
		expect(thumbnails).toHaveLength(2);
		for (const thumbnail of thumbnails)
			expect(thumbnail).toHaveAttribute("src", "blob:thumb");
		expect(screen.getByText("2 de 3")).toBeVisible();
	});

	it("keeps only 3 photos when 4 are chosen and hides the add button", async () => {
		render(<Harness />);
		await choose(["a", "b", "c", "d"].map((n) => jpeg(`${n}.jpg`)));
		expect(await screen.findAllByRole("img")).toHaveLength(3);
		expect(screen.getByRole("alert")).toHaveTextContent("Cabem só 3 fotos.");
		expect(screen.queryByRole("button", { name: /Foto$/ })).toBeNull();
	});

	it("frees a slot when a photo is removed", async () => {
		render(<Harness />);
		await choose([jpeg("a.jpg"), jpeg("b.jpg"), jpeg("c.jpg")]);
		await userEvent.click(await screen.findByLabelText("Tirar foto 2"));
		expect(screen.getAllByRole("img")).toHaveLength(2);
		expect(screen.getByRole("button", { name: /Foto$/ })).toBeEnabled();
	});

	it("shows an error and adds nothing for a photo the browser cannot open", async () => {
		reduce.mockRejectedValue(new ImageUnreadableError());
		render(<Harness />);
		await choose([jpeg("broken.jpg")]);
		await waitFor(() =>
			expect(screen.getByRole("alert")).toHaveTextContent("Não consegui abrir"),
		);
		expect(screen.queryAllByRole("img")).toHaveLength(0);
	});
});
