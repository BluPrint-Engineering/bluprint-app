import { PIN_CONTRACTOR_INVALID } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OBRA } from "@/test/locationPage";
import {
	contractor,
	geral,
	kitchen,
	luz,
	openPlanScreen,
	type PinItem,
	type PlanScreen,
	pin,
	pinServer,
	planRegion,
	plumbing,
	tapPlan,
	wack,
	water,
} from "@/test/planPins";
import { project } from "@/test/projectsApi";
import { problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const reduce = vi.hoisted(() => vi.fn());
vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage: reduce,
}));

const user = userEvent.setup({ delay: null });

beforeEach(() => {
	URL.createObjectURL = vi.fn(() => "blob:thumbnail");
	URL.revokeObjectURL = vi.fn();
	reduce.mockImplementation(async () => ({
		photo: new Blob(["photo"], { type: "image/jpeg" }),
		thumbnail: new Blob(["thumbnail"], { type: "image/jpeg" }),
		width: 2048,
		height: 1536,
	}));
});

afterEach(() => {
	resetStubsAndToasts();
	vi.restoreAllMocks();
});

function open(screenState: Omit<PlanScreen, "writes">) {
	const server = pinServer(screenState.pins);
	openPlanScreen({ ...screenState, writes: server.handler });
	return server;
}

const form = () => screen.findByRole("form", { name: "Pin novo" });

async function attachPhoto() {
	await user.upload(
		screen.getByTestId("photo-input"),
		new File(["jpeg"], "vazamento.jpg", { type: "image/jpeg" }),
	);
	await screen.findByRole("img", { name: "Foto 1" });
}

async function fillOnGeral() {
	await attachPhoto();
	await user.type(screen.getByLabelText("Título"), "Registro pingando");
	await user.selectOptions(screen.getByLabelText("Cômodo"), "Cozinha");
	await user.click(screen.getByRole("radio", { name: "Hidráulica" }));
}

const save = () =>
	user.click(screen.getByRole("button", { name: "Salvar pin" }));

const errorOf = (label: string) =>
	screen.getByLabelText(label).closest("[data-slot=field]");

describe("#490: a tap on the plan opens Pin novo", () => {
	const leak: PinItem = pin(geral, {
		title: "Ralo sem caimento",
		disciplineId: plumbing.id,
		roomId: kitchen.id,
		contractorId: null,
		x: 0.7,
		y: 0.7,
	});

	it("marks the tapped point and puts the form in place of the list, sending nothing", async () => {
		const server = open({ plans: [geral], pins: [leak] });
		await screen.findByRole("list", { name: "Pins" });
		await tapPlan("Planta baixa 901", 0.3, 0.4);

		expect(await form()).toBeVisible();
		expect(screen.queryByRole("list", { name: "Pins" })).toBeNull();
		const drawn = within(await planRegion("Planta baixa 901"));
		expect(
			drawn.getByRole("img", { name: "Pin novo, selecionado" }).parentElement,
		).toHaveStyle({ left: "30%", top: "40%" });
		expect(server.uploads).toEqual([]);
		expect(server.sent).toEqual([]);
	});

	it("moves the point on another tap and keeps what was typed", async () => {
		open({ plans: [geral], pins: [] });
		await tapPlan("Planta baixa 901", 0.3, 0.4);
		await user.type(await screen.findByLabelText("Título"), "Tomada solta");
		await tapPlan("Planta baixa 901", 0.6, 0.2);

		const drawn = within(await planRegion("Planta baixa 901"));
		expect(
			drawn.getByRole("img", { name: "Pin novo, selecionado" }).parentElement,
		).toHaveStyle({ left: "60%", top: "20%" });
		expect(screen.getByLabelText("Título")).toHaveValue("Tomada solta");
	});

	it("shows each missing field's error on the field and sends nothing", async () => {
		const server = open({ plans: [geral], pins: [] });
		await tapPlan("Planta baixa 901", 0.3, 0.4);
		await form();
		await save();

		expect(await screen.findByText("Adicione uma foto ao pin.")).toBeVisible();
		expect(errorOf("Título")).toHaveTextContent("Dê um título ao pin.");
		expect(errorOf("Cômodo")).toHaveTextContent("Escolha o cômodo.");
		expect(screen.getByText("Escolha a disciplina.")).toBeVisible();
		expect(server.uploads).toEqual([]);
		expect(server.sent).toEqual([]);
	});

	it("stops the title at 60 characters and counts them", async () => {
		open({ plans: [geral], pins: [] });
		await tapPlan("Planta baixa 901", 0.3, 0.4);
		const title = await screen.findByLabelText("Título");
		expect(screen.getByText("0 de 60")).toBeVisible();
		await user.type(
			title,
			"Infiltração no teto do banheiro social perto do ralo e do box",
		);

		expect(title).toHaveValue(
			"Infiltração no teto do banheiro social perto do ralo e do bo",
		);
		expect(screen.getByText("60 de 60")).toBeVisible();
	});

	it("asks for the discipline only on Geral", async () => {
		open({ plans: [geral, water], pins: [] });
		await tapPlan("Planta baixa 901", 0.3, 0.4);
		const disciplines = within(
			await screen.findByRole("radiogroup", { name: "Disciplina" }),
		);
		expect(
			disciplines.getAllByRole("radio").map((each) => each.textContent),
		).toEqual(["Hidráulica", "Elétrica"]);

		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		await user.click(screen.getByRole("button", { name: /^Hidráulica/ }));
		await tapPlan("Hidráulica 901", 0.3, 0.4);
		await form();
		expect(screen.queryByRole("radiogroup", { name: "Disciplina" })).toBeNull();
	});

	it("fills Empresa when the discipline has a single active company, and offers only the active ones", async () => {
		const retired = contractor("Hidro Antiga", plumbing.id, false);
		open({
			plans: [geral, water],
			pins: [],
			contractors: [wack, luz, retired],
		});
		await user.click(
			await screen.findByRole("button", { name: /^Hidráulica/ }),
		);
		await tapPlan("Hidráulica 901", 0.3, 0.4);
		const company = await screen.findByLabelText("Empresa (opcional)");
		expect(company).toHaveDisplayValue("Wack Hidráulica");
		expect(
			within(company)
				.getAllByRole("option")
				.map((each) => each.textContent),
		).toEqual(["Sem empresa", "Wack Hidráulica"]);

		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		await user.click(screen.getByRole("button", { name: /^Geral/ }));
		await tapPlan("Planta baixa 901", 0.3, 0.4);
		expect(
			await screen.findByLabelText("Empresa (opcional)"),
		).toHaveDisplayValue("Sem empresa");
		await user.click(screen.getByRole("radio", { name: "Elétrica" }));
		expect(screen.getByLabelText("Empresa (opcional)")).toHaveDisplayValue(
			"Luz Forte Elétrica",
		);
	});

	it("leaves Empresa blank when two active companies serve the discipline", async () => {
		const second = contractor("Aquaflux", plumbing.id);
		open({ plans: [water], pins: [], contractors: [wack, second] });
		await tapPlan("Hidráulica 901", 0.3, 0.4);
		expect(
			await screen.findByLabelText("Empresa (opcional)"),
		).toHaveDisplayValue("Sem empresa");
	});

	it("sends the photo and its thumbnail, then the pin with the device's id, and lists it", async () => {
		const server = open({ plans: [geral], pins: [leak] });
		await tapPlan("Planta baixa 901", 0.25, 0.5);
		await form();
		await fillOnGeral();
		await save();

		expect(
			await within(
				await screen.findByRole("list", { name: "Pins" }),
			).findByText("Registro pingando"),
		).toBeVisible();
		expect(await screen.findByText(/^Pin \d+ salvo\.$/)).toBeVisible();
		const [sent] = server.sent;
		expect(server.uploads.map(({ purpose }) => purpose)).toEqual([
			"pin_photo",
			"thumbnail",
		]);
		expect(sent).toEqual({
			id: expect.stringMatching(/^[0-9a-f-]{14}7/),
			planId: geral.id,
			disciplineId: plumbing.id,
			roomId: kitchen.id,
			contractorId: wack.id,
			title: "Registro pingando",
			description: null,
			x: 0.25,
			y: 0.5,
			photos: [
				{
					id: expect.any(String),
					fileId: server.uploads[0]?.id,
					thumbnailId: server.uploads[1]?.id,
				},
			],
		});
		expect(screen.queryByRole("form", { name: "Pin novo" })).toBeNull();
	});

	it("warns without signal, keeps the form with the photo, and Tentar de novo sends the same pin", async () => {
		const server = open({ plans: [geral], pins: [] });
		await tapPlan("Planta baixa 901", 0.25, 0.5);
		await form();
		await fillOnGeral();
		vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
		server.setOffline(true);
		await save();

		expect(
			await screen.findByText(
				"Sem conexão. O pin não foi salvo, e as fotos continuam aqui.",
			),
		).toBeVisible();
		expect(screen.getByRole("img", { name: "Foto 1" })).toBeVisible();
		expect(screen.getByLabelText("Título")).toHaveValue("Registro pingando");

		vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
		server.setOffline(false);
		await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
		await within(await screen.findByRole("list", { name: "Pins" })).findByText(
			"Registro pingando",
		);
		expect(server.sent).toHaveLength(1);
	});

	it("sends the same ids again when the answer to a saved pin was lost, and keeps one pin", async () => {
		const pins: PinItem[] = [];
		const server = open({ plans: [geral], pins });
		await tapPlan("Planta baixa 901", 0.25, 0.5);
		await form();
		await fillOnGeral();
		server.answerNext("lost");
		await save();
		await screen.findByText(
			"Não foi possível salvar o pin. Confira sua conexão e tente de novo.",
		);

		await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
		await within(await screen.findByRole("list", { name: "Pins" })).findByText(
			"Registro pingando",
		);
		const [first, second] = server.sent;
		expect(second).toEqual(first);
		expect(server.uploads.map(({ id }) => id)).toEqual([
			first?.photos[0]?.fileId,
			first?.photos[0]?.thumbnailId,
			first?.photos[0]?.fileId,
			first?.photos[0]?.thumbnailId,
		]);
		expect(pins).toHaveLength(1);
	});

	it("puts a company the server refused on the Empresa field", async () => {
		const server = open({ plans: [geral], pins: [] });
		await tapPlan("Planta baixa 901", 0.25, 0.5);
		await form();
		await fillOnGeral();
		server.answerNext(problem(409, PIN_CONTRACTOR_INVALID));
		await save();

		await waitFor(() =>
			expect(errorOf("Empresa (opcional)")).toHaveTextContent(
				"Esta empresa não atende mais a disciplina. Escolha outra.",
			),
		);
		expect(await form()).toBeVisible();
	});

	it("closes the form on Cancelar and brings the list back, sending nothing", async () => {
		const server = open({ plans: [geral], pins: [leak] });
		await tapPlan("Planta baixa 901", 0.3, 0.4);
		await user.type(await screen.findByLabelText("Título"), "Tomada solta");
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(await screen.findByRole("list", { name: "Pins" })).toBeVisible();
		expect(screen.queryByRole("img", { name: /^Pin novo/ })).toBeNull();
		expect(await planRegion("Planta baixa 901")).toHaveFocus();
		expect(server.sent).toEqual([]);
	});

	it("opens no form on a tap in a delivered project", async () => {
		const delivered = { ...project(3, "admin", "delivered"), id: OBRA.id };
		open({ plans: [geral], pins: [leak], summary: delivered });
		await screen.findByRole("list", { name: "Pins" });
		await tapPlan("Planta baixa 901", 0.3, 0.4);

		expect(screen.getByRole("list", { name: "Pins" })).toBeVisible();
		expect(screen.queryByRole("form", { name: "Pin novo" })).toBeNull();
		expect(screen.queryByRole("img", { name: /^Pin novo/ })).toBeNull();
	});
});
