import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, type Mock, vi } from "vitest";
import { pinServer } from "@/test/pinServer";
import { openPlanScreen, type PlanScreen } from "@/test/planPins";

export const user = userEvent.setup({ delay: null });

export const reducedPhoto = () => ({
	photo: new Blob(["photo"], { type: "image/jpeg" }),
	thumbnail: new Blob(["thumbnail"], { type: "image/jpeg" }),
	width: 2048,
	height: 1536,
});

export function fakePhotoReduction(reduce: Mock) {
	URL.createObjectURL = vi.fn(() => "blob:thumbnail");
	URL.revokeObjectURL = vi.fn();
	reduce.mockImplementation(async () => reducedPhoto());
}

export function held<T>() {
	let release: (value: T) => void = () => undefined;
	const promise = new Promise<T>((done) => {
		release = done;
	});
	return { promise, release };
}

export function openNewPinScreen(screenState: Omit<PlanScreen, "writes">) {
	const server = pinServer(screenState.pins);
	openPlanScreen({ ...screenState, writes: server.handler });
	return server;
}

export const pinForm = () => screen.findByRole("form", { name: "Pin novo" });

export async function clickConcluir() {
	const button = await screen.findByRole("button", { name: "Concluir" });
	await waitFor(() =>
		expect(getComputedStyle(button).pointerEvents).not.toBe("none"),
	);
	await user.click(button);
}

export async function concludePhoto() {
	await clickConcluir();
	await screen.findByRole("img", { name: "Foto 1" });
}

export async function attachPhoto() {
	await user.upload(
		screen.getByTestId("photo-input"),
		new File(["jpeg"], "vazamento.jpg", { type: "image/jpeg" }),
	);
	await concludePhoto();
}

export async function fillOnGeral() {
	await attachPhoto();
	await user.type(screen.getByLabelText("Título"), "Registro pingando");
	await user.selectOptions(screen.getByLabelText("Cômodo"), "Cozinha");
	await user.click(screen.getByRole("radio", { name: "Hidráulica" }));
}

export const savePin = () =>
	user.click(screen.getByRole("button", { name: "Salvar pin" }));

export const errorOf = (label: string) =>
	screen.getByLabelText(label).closest("[data-slot=field]");
