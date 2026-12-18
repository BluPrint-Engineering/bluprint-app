import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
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

function Harness({ kept = [] }: { kept?: PinPhoto[] }) {
	const [photos, setPhotos] = useState<PinPhoto[]>(kept);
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

async function conclude() {
	await userEvent.click(
		await screen.findByRole("button", { name: "Concluir" }),
	);
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("PhotoField", () => {
	it("opens the viewer on the first chosen photo and keeps the photo in the row after Concluir (#600)", async () => {
		render(<Harness />);
		await choose([jpeg("a.jpg"), jpeg("b.jpg")]);
		const viewer = await screen.findByRole("dialog");
		expect(within(viewer).getByText("Foto 1 de 2")).toBeVisible();
		for (const name of ["Girar", "Recortar", "Trocar", "Apagar"]) {
			expect(within(viewer).getByRole("button", { name })).toBeVisible();
		}
		await conclude();
		expect(screen.getAllByRole("img")).toHaveLength(2);
		expect(screen.getByText("2 de 3")).toBeVisible();
	});

	it("opens the same viewer again on a touch of the thumbnail (#600)", async () => {
		render(<Harness />);
		await choose([jpeg("a.jpg"), jpeg("b.jpg")]);
		await conclude();
		await userEvent.click(screen.getByRole("button", { name: "Foto 2" }));
		expect(
			within(await screen.findByRole("dialog")).getByText("Foto 2 de 2"),
		).toBeVisible();
	});

	it("takes the photo out of the row when Apagar is confirmed in the viewer (#600)", async () => {
		render(<Harness />);
		await choose([jpeg("a.jpg"), jpeg("b.jpg")]);
		await userEvent.click(
			await screen.findByRole("button", { name: "Apagar" }),
		);
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Apagar",
			}),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(screen.getAllByRole("img")).toHaveLength(1);
		expect(screen.getByText("1 de 3")).toBeVisible();
	});

	it("shows a thumbnail per chosen photo and the count", async () => {
		render(<Harness />);
		await choose([jpeg("a.jpg"), jpeg("b.jpg")]);
		await conclude();
		const thumbnails = await screen.findAllByRole("img");
		expect(thumbnails).toHaveLength(2);
		for (const thumbnail of thumbnails)
			expect(thumbnail).toHaveAttribute("src", "blob:thumb");
		expect(screen.getByText("2 de 3")).toBeVisible();
	});

	it("keeps only 3 photos when 4 are chosen and hides the add button", async () => {
		render(<Harness />);
		await choose(["a", "b", "c", "d"].map((n) => jpeg(`${n}.jpg`)));
		await conclude();
		expect(await screen.findAllByRole("img")).toHaveLength(3);
		expect(screen.getByRole("alert")).toHaveTextContent("Cabem só 3 fotos.");
		expect(screen.queryByRole("button", { name: /Foto$/ })).toBeNull();
	});

	it("frees a slot when a photo is removed", async () => {
		render(<Harness />);
		await choose([jpeg("a.jpg"), jpeg("b.jpg"), jpeg("c.jpg")]);
		await conclude();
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

	it("shows a photo kept only on the server from its thumbnail there, and drops it with a message when that thumbnail does not load", async () => {
		const onServer: PinPhoto = {
			id: "0193b5c0-0000-7000-8000-000000000001",
			fileId: "0193b5c0-0000-7000-8000-000000000002",
			thumbnailId: "0193b5c0-0000-7000-8000-000000000003",
			image: null,
		};
		render(<Harness kept={[onServer]} />);
		const thumbnail = screen.getByRole("img", { name: "Foto 1" });
		expect(thumbnail).toHaveAttribute(
			"src",
			"/api/files/0193b5c0-0000-7000-8000-000000000003",
		);

		fireEvent.error(thumbnail);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Uma foto não chegou ao servidor. Tire de novo.",
		);
		expect(screen.queryAllByRole("img")).toHaveLength(0);
		expect(screen.getByText("0 de 3")).toBeVisible();
	});
});
