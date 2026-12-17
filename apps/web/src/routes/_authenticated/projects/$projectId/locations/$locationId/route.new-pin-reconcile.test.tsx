import { PIN_NOT_FOUND } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pathOf } from "@/test/locationPage";
import {
	attachPhoto,
	fakePhotoReduction,
	fillOnGeral,
	openNewPinScreen,
	pinForm,
	savePin,
	user,
} from "@/test/newPinForm";
import { pinServer } from "@/test/pinServer";
import {
	geral,
	kitchen,
	living,
	type PinItem,
	planPinsApi,
	tapPlan,
	unit,
	wack,
} from "@/test/planPins";
import { problem, renderAt } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { expiringServer, signInAgain } from "@/test/sessionExpiry";

const reduce = vi.hoisted(() => vi.fn());
vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage: reduce,
}));

beforeEach(() => fakePhotoReduction(reduce));

afterEach(() => {
	localStorage.clear();
	resetStubsAndToasts();
	vi.restoreAllMocks();
});

const LOST =
	"Não foi possível salvar o pin. Confira sua conexão e tente de novo.";

type Server = ReturnType<typeof pinServer>;

function savedNumber(server: Server) {
	const [saved] = server.stored.values();
	if (!saved) throw new Error("the server kept no pin");
	return saved.number;
}

async function saveAndLoseTheAnswer(server: Server) {
	await tapPlan("Planta baixa 901", 0.25, 0.5);
	await pinForm();
	await fillOnGeral();
	server.answerNext("lost");
	await savePin();
	await screen.findByText(LOST);
}

async function retryAndFindItSaved(server: Server) {
	await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
	const number = savedNumber(server);
	await screen.findByRole("button", { name: `Atualizar pin ${number}` });
	return number;
}

const savedBefore = (number: number) =>
	`O pin ${number} já tinha sido salvo, na versão anterior. Toque em Atualizar pin ${number} para gravar as mudanças.`;

async function retitle(title: string) {
	await user.clear(screen.getByLabelText("Título"));
	await user.type(screen.getByLabelText("Título"), title);
}

describe("#490: Tentar de novo after a lost answer checks the pin the server kept", () => {
	it("keeps a title changed after the lost answer, says the pin was already saved, and Atualizar sends only the edit", async () => {
		const pins: PinItem[] = [];
		const server = openNewPinScreen({ plans: [geral], pins });
		await saveAndLoseTheAnswer(server);
		await retitle("Registro pingando na pia");

		const number = await retryAndFindItSaved(server);
		expect(screen.getByText(savedBefore(number))).toBeVisible();
		expect(screen.getByLabelText("Título")).toHaveValue(
			"Registro pingando na pia",
		);

		await user.click(
			screen.getByRole("button", { name: `Atualizar pin ${number}` }),
		);
		expect(await screen.findByText(`Pin ${number} atualizado.`)).toBeVisible();
		await within(await screen.findByRole("list", { name: "Pins" })).findByText(
			"Registro pingando na pia",
		);
		expect(server.edits).toEqual([
			{
				title: "Registro pingando na pia",
				description: null,
				roomId: kitchen.id,
				contractorId: wack.id,
			},
		]);
		expect(server.moves).toEqual([]);
		expect(server.sent).toHaveLength(2);
		expect(pins).toHaveLength(1);
	});

	it("moves a point tapped after the lost answer on Atualizar, with no edit when nothing else changed", async () => {
		const server = openNewPinScreen({ plans: [geral], pins: [] });
		await saveAndLoseTheAnswer(server);
		await tapPlan("Planta baixa 901", 0.6, 0.3);

		const number = await retryAndFindItSaved(server);
		await user.click(
			screen.getByRole("button", { name: `Atualizar pin ${number}` }),
		);
		expect(await screen.findByText(`Pin ${number} atualizado.`)).toBeVisible();
		expect(server.moves).toEqual([{ planId: geral.id, x: 0.6, y: 0.3 }]);
		expect(server.edits).toEqual([]);
		expect(server.stored.get(server.sent[0]?.id ?? "")).toMatchObject({
			x: 0.6,
			y: 0.3,
		});
	});

	it("puts back the saved photo and discipline, locks them, and says they do not change on a saved pin", async () => {
		const server = openNewPinScreen({ plans: [geral], pins: [] });
		await saveAndLoseTheAnswer(server);
		await user.click(screen.getByRole("button", { name: "Tirar foto 1" }));
		await attachPhoto();
		await user.click(screen.getByRole("radio", { name: "Elétrica" }));

		const number = await retryAndFindItSaved(server);
		expect(
			screen.getByText(
				`${savedBefore(number)} As fotos e a disciplina não mudam num pin salvo e voltaram ao que foi salvo.`,
			),
		).toBeVisible();
		expect(screen.getByRole("img", { name: "Foto 1" })).toHaveAttribute(
			"src",
			`/api/files/${server.sent[0]?.photos[0]?.thumbnailId}`,
		);
		expect(screen.getByRole("radio", { name: "Hidráulica" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "Elétrica" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Tirar foto 1" })).toBeDisabled();
		expect(screen.getByLabelText("Empresa (opcional)")).toHaveDisplayValue(
			wack.name,
		);

		await user.click(
			screen.getByRole("button", { name: `Atualizar pin ${number}` }),
		);
		expect(await screen.findByText(`Pin ${number} salvo.`)).toBeVisible();
		expect(server.edits).toEqual([]);
		expect(server.moves).toEqual([]);
	});

	it("says the pin was deleted when Atualizar finds it gone", async () => {
		const server = openNewPinScreen({ plans: [geral], pins: [] });
		await saveAndLoseTheAnswer(server);
		await retitle("Registro pingando na pia");
		const number = await retryAndFindItSaved(server);

		server.answerNext(problem(404, PIN_NOT_FOUND));
		await user.click(
			screen.getByRole("button", { name: `Atualizar pin ${number}` }),
		);
		expect(
			await screen.findByText(
				"Este pin foi excluído. Cancele para voltar aos pins.",
			),
		).toBeVisible();
		expect(screen.getByRole("form", { name: "Pin novo" })).toBeVisible();
	});

	it("opens the saved pin's edit with the typed title when the session ends on Atualizar", async () => {
		const pins: PinItem[] = [];
		const stored = pinServer(pins);
		const session = expiringServer(
			planPinsApi({ plans: [geral], pins, writes: stored.handler }),
		);
		renderAt(pathOf(unit.id));
		await saveAndLoseTheAnswer(stored);
		await retitle("Registro pingando na pia");
		await user.selectOptions(screen.getByLabelText("Cômodo"), living.name);
		const number = await retryAndFindItSaved(stored);

		session.expireNextWrite();
		await user.click(
			screen.getByRole("button", { name: `Atualizar pin ${number}` }),
		);
		await signInAgain();
		const edit = await screen.findByRole("region", {
			name: `Editar pin ${number}`,
		});
		expect(within(edit).getByLabelText("Título")).toHaveValue(
			"Registro pingando na pia",
		);
		expect(within(edit).getByLabelText("Cômodo")).toHaveDisplayValue(
			living.name,
		);
		expect(stored.edits).toEqual([]);
	});
});
