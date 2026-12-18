import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";
import { OBRA, pathOf } from "@/test/locationPage";
import { pinServer } from "@/test/pinServer";
import {
	geral,
	kitchen,
	pin,
	planPinsApi,
	planRegion,
	tapPlan,
	unit,
} from "@/test/planPins";
import { expiringServer } from "@/test/sessionExpiry";
import { click, type Entry, type Page, user } from "./entry";

const PLAN = geral.name;
const title = () => screen.findByRole("textbox", { name: "Título" });
const room = () => screen.findByRole("combobox", { name: "Cômodo" });
const plumbing = () => screen.findByRole("radio", { name: "Hidráulica" });
const photo = () => screen.queryByRole("img", { name: "Foto 1" });
const atPlan = () => planRegion(PLAN);

function createPinEntry(
	base: string,
	stored: ReturnType<typeof pinServer>,
): Entry {
	const upload = [
		`POST ${base}/files`,
		expect.stringMatching(/^PUT \/[\w-]+$/),
		expect.stringMatching(new RegExp(`^POST ${base}/files/[\\w-]+/confirm$`)),
	];
	return {
		open: () => tapPlan(PLAN, 0.25, 0.5),
		fill: async () => {
			const uploaded = stored.confirmed.length + 2;
			await user.upload(
				screen.getByTestId("photo-input"),
				new File(["jpeg"], "vazamento.jpg", { type: "image/jpeg" }),
			);
			await user.click(await screen.findByRole("button", { name: "Concluir" }));
			await screen.findByRole("img", { name: "Foto 1" });
			await user.type(await title(), "Registro pingando");
			await user.selectOptions(await room(), kitchen.name);
			await user.click(await plumbing());
			await waitFor(() => expect(stored.confirmed).toHaveLength(uploaded));
		},
		expectTyped: async () => {
			expect(await title()).toHaveValue("Registro pingando");
			expect(photo()).toBeInTheDocument();
			expect(await room()).toHaveDisplayValue(kitchen.name);
			expect(await plumbing()).toBeChecked();
		},
		expectCurrent: async () => {
			expect(await title()).toHaveValue("");
			expect(photo()).toBeNull();
			expect(await room()).toHaveValue("");
			expect(await plumbing()).not.toBeChecked();
		},
		afterRestore: async () => {
			const marker = within(await atPlan()).getByRole("img", {
				name: "Pin novo, selecionado",
			});
			expect(marker.parentElement).toHaveStyle({ left: "25%", top: "50%" });
		},
		afterSave: async () => {
			const listed = await screen.findByRole("list", { name: "Pins" });
			await within(listed).findByText("Registro pingando");
		},
		submit: click("button", "Salvar pin"),
		cancel: click("button", "Cancelar"),
		shows: ["Título"],
		focusAfterCancel: atPlan,
		focusAfterSave: atPlan,
		writesOnFill: [...upload, ...upload],
		request: `POST ${base}/pins`,
	};
}

export function newPinPage(phone = false): Page {
	URL.createObjectURL = () => "blob:thumbnail";
	URL.revokeObjectURL = () => undefined;
	const pins = [
		pin(geral, {
			title: "Ralo sem caimento",
			disciplineId: geral.disciplineId,
			roomId: kitchen.id,
			contractorId: null,
			x: 0.7,
			y: 0.7,
		}),
	];
	const stored = pinServer(pins);
	const server = expiringServer(
		planPinsApi({ plans: [geral], pins, writes: stored.handler }),
	);
	return {
		path: pathOf(unit.id),
		...(phone && { phone: true }),
		ready: () => screen.findAllByRole("img", { name: /^Pin \d+/ }),
		inline: ["Título"],
		entries: {
			createPin: createPinEntry(`/api/projects/${OBRA.id}`, stored),
		},
		server,
	};
}
