import {
	PIN_PLAN_SUPERSEDED,
	PIN_ROOM_INVALID,
	PROJECT_DELIVERED,
} from "@bluprint/shared";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OBRA } from "@/test/locationPage";
import {
	errorOf,
	fakePhotoReduction,
	fillOnGeral,
	held,
	openNewPinScreen,
	pinForm,
	reducedPhoto,
	savePin,
	user,
} from "@/test/newPinForm";
import {
	bathroom,
	general,
	geral,
	kitchen,
	living,
	type PlanScreen,
	pin,
	plan,
	planRegion,
	plumbing,
	tapPlan,
} from "@/test/planPins";
import { project } from "@/test/projectsApi";
import { problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { setViewport } from "@/test/viewport";

const reduce = vi.hoisted(() => vi.fn());
vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage: reduce,
}));

beforeEach(() => fakePhotoReduction(reduce));

afterEach(() => {
	resetStubsAndToasts();
	vi.restoreAllMocks();
	setViewport("desktop");
});

const PLAN = geral.name;

async function openForm(screenState: Omit<PlanScreen, "writes">) {
	const server = openNewPinScreen(screenState);
	await tapPlan(PLAN, 0.25, 0.5);
	await pinForm();
	return server;
}

const salvar = () => screen.getByRole("button", { name: "Salvar pin" });

const drawnDraft = async () =>
	within(await planRegion(PLAN)).getByRole("img", {
		name: "Pin novo, selecionado",
	}).parentElement;

describe("#490: Pin novo sends only what is ready and still allowed", () => {
	it("keeps Salvar off while a photo is being prepared, then sends the photo with the pin", async () => {
		const preparing = held<ReturnType<typeof reducedPhoto>>();
		reduce.mockReturnValueOnce(preparing.promise);
		const server = await openForm({ plans: [geral], pins: [] });
		await user.upload(
			screen.getByTestId("photo-input"),
			new File(["jpeg"], "vazamento.jpg", { type: "image/jpeg" }),
		);
		await user.type(screen.getByLabelText("Título"), "Registro pingando");
		await user.selectOptions(screen.getByLabelText("Cômodo"), kitchen.name);
		await user.click(screen.getByRole("radio", { name: "Hidráulica" }));
		expect(salvar()).toBeDisabled();
		await user.click(salvar());
		expect(server.sent).toEqual([]);

		preparing.release(reducedPhoto());
		await screen.findByRole("img", { name: "Foto 1" });
		await savePin();
		await waitFor(() => expect(server.sent).toHaveLength(1));
		expect(server.sent[0]?.photos).toHaveLength(1);
	});

	it("locks the photos and the point while the pin is being sent", async () => {
		const answer = held<Response>();
		const server = await openForm({ plans: [geral], pins: [] });
		await fillOnGeral();
		server.answerNext(answer.promise);
		await savePin();

		expect(
			await screen.findByRole("button", { name: "Salvando…" }),
		).toBeDisabled();
		expect(screen.getByRole("button", { name: "Tirar foto 1" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Foto" })).toBeDisabled();
		await tapPlan(PLAN, 0.6, 0.6);
		expect(await drawnDraft()).toHaveStyle({ left: "25%", top: "50%" });

		answer.release(await problem(500, "INTERNAL"));
		await screen.findByRole("button", { name: "Tentar de novo" });
		expect(screen.getByRole("button", { name: "Foto" })).toBeEnabled();
	});

	it("opens no form on Geral where no specific discipline applies", async () => {
		const leak = pin(geral, {
			title: "Ralo sem caimento",
			disciplineId: plumbing.id,
			roomId: kitchen.id,
			contractorId: null,
			x: 0.7,
			y: 0.7,
		});
		openNewPinScreen({ plans: [geral], pins: [leak], disciplinesApply: false });
		await screen.findByRole("list", { name: "Pins" });
		await tapPlan(PLAN, 0.3, 0.4);

		expect(screen.getByRole("list", { name: "Pins" })).toBeVisible();
		expect(screen.queryByRole("form", { name: "Pin novo" })).toBeNull();
		expect(screen.queryByRole("img", { name: /^Pin novo/ })).toBeNull();
	});

	it("keeps what was typed and turns Salvar off when the project was delivered meanwhile", async () => {
		const summary = { ...OBRA };
		const server = await openForm({ plans: [geral], pins: [], summary });
		await fillOnGeral();
		Object.assign(summary, {
			...project(3, "admin", "delivered"),
			id: OBRA.id,
		});
		server.answerNext(problem(409, PROJECT_DELIVERED));
		await savePin();

		await waitFor(() => expect(salvar()).toBeDisabled());
		expect(
			screen.getByText("A obra foi entregue e não recebe pins novos."),
		).toBeVisible();
		expect(screen.getByLabelText("Título")).toHaveValue("Registro pingando");
		expect(screen.getByRole("img", { name: "Foto 1" })).toBeVisible();
		expect(server.sent).toHaveLength(1);
	});

	it("clears a room the server refused, so Salvar does not send it again, and offers only the rooms the location still has", async () => {
		const rooms = [living, kitchen, bathroom];
		const server = await openForm({ plans: [geral], pins: [], rooms });
		await fillOnGeral();
		rooms.splice(rooms.indexOf(kitchen), 1);
		server.answerNext(problem(409, PIN_ROOM_INVALID));
		await savePin();

		await waitFor(() =>
			expect(errorOf("Cômodo")).toHaveTextContent(
				"Este cômodo não está mais no local. Escolha outro.",
			),
		);
		const room = screen.getByLabelText("Cômodo");
		expect(room).toHaveValue("");
		expect(
			within(room)
				.getAllByRole("option")
				.map((each) => each.textContent),
		).toEqual(["Escolha o cômodo", living.name, bathroom.name]);
		expect(screen.getByLabelText("Título")).toHaveValue("Registro pingando");

		fireEvent.click(salvar());
		await waitFor(() =>
			expect(errorOf("Cômodo")).toHaveTextContent("Escolha o cômodo."),
		);
		expect(server.sent).toHaveLength(1);
	});

	it("reads the plans again when Cancelar leaves a draft on a plan a revision replaced", async () => {
		const plans = [geral];
		const server = await openForm({ plans, pins: [] });
		await fillOnGeral();
		plans.splice(0, 1, plan("Planta baixa 901 revisada", general.id));
		server.answerNext(problem(409, PIN_PLAN_SUPERSEDED));
		await savePin();
		await screen.findByText(
			"Uma revisão substituiu esta planta. Cancele e marque o ponto na planta atual.",
		);
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(await planRegion("Planta baixa 901 revisada")).toBeVisible();
	});
});

describe("#490: Pin novo on the phone", () => {
	it("keeps Cancelar and Salvar above the keyboard while Título is typed", async () => {
		setViewport("phone");
		const viewport = Object.assign(new EventTarget(), {
			height: window.innerHeight,
			offsetTop: 0,
			scale: 1,
		});
		vi.stubGlobal("visualViewport", viewport);
		await openForm({ plans: [geral], pins: [] });
		await user.click(screen.getByLabelText("Título"));
		viewport.height = window.innerHeight - 350;
		viewport.dispatchEvent(new Event("resize"));

		await waitFor(() =>
			expect(salvar().closest(".fixed")).toHaveStyle({ bottom: "350px" }),
		);
	});
});
