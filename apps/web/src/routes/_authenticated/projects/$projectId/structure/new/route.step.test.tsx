import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { structureDraftKey } from "@/features/structure";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	chooseFinals,
	createButton,
	describeTower,
	finalsButton,
	OBRA,
	open,
	pathFor,
	scenario,
	seedDraft,
	toStepOnPhone,
	typeInto,
	user,
	WIZARD_PATH,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

const DISCARD_QUESTION = "Descartar o que você montou?";

function stepCounter() {
	const text = screen.getByText(/^Passo \d+ de \d+$/).textContent ?? "";
	const [, current, total] = /^Passo (\d+) de (\d+)$/.exec(text) ?? [];
	return { current: Number(current), total: Number(total) };
}

const draftOf = (towerId?: string) =>
	localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id, towerId));

describe("the wizard's step in the address", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
		window.history.replaceState(null, "", "/");
	});

	describe("on the phone", () => {
		test("moves the address to the next step and adds a history entry", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			expect(router.state.location.search).toEqual({});
			const entries = router.history.length;

			await user.click(
				await screen.findByRole("button", { name: "Continuar · Áreas comuns" }),
			);

			expect(
				await screen.findByRole("heading", { level: 2, name: "Áreas comuns" }),
			).toBeInTheDocument();
			expect(router.state.location.search).toEqual({ step: 2 });
			expect(router.history.length).toBe(entries + 1);
		});

		test("goes back one step with the device's back, without asking and without touching the draft", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Tipologias");
			const before = stepCounter();
			const saved = draftOf();
			expect(saved).not.toBeNull();

			act(() => router.history.back());

			await screen.findByText(`Passo ${before.current - 1} de ${before.total}`);
			expect(
				screen.queryByRole("heading", { level: 2, name: "Tipologias" }),
			).not.toBeInTheDocument();
			expect(screen.queryByText(DISCARD_QUESTION)).not.toBeInTheDocument();
			expect(draftOf()).toBe(saved);
		});

		test("leaves the wizard from the first step with the device's back and meets the discard question", async () => {
			setViewport("phone");
			stubApi(signedIn, { api: wizardApi().handler });
			const { router } = renderAt("/projects", { browserHistory: true });
			await act(() =>
				router.navigate({
					to: "/projects/$projectId/structure/new",
					params: { projectId: OBRA.id },
				}),
			);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Áreas comuns");
			expect(router.state.location.search).toEqual({ step: 2 });

			act(() => router.history.back());
			await screen.findByRole("heading", {
				level: 2,
				name: "Torres e andares",
			});
			expect(screen.queryByText(DISCARD_QUESTION)).not.toBeInTheDocument();

			act(() => router.history.back());

			expect(await screen.findByText(DISCARD_QUESTION)).toBeInTheDocument();
			expect(router.state.location.pathname).toBe(WIZARD_PATH);
			expect(draftOf()).not.toBeNull();
		});

		test("reopens on the same step with the draft after a reload", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Tipologias");
			const before = stepCounter();
			const address = router.state.location.href;
			cleanup();

			renderAt(address);

			expect(
				await screen.findByRole("heading", { level: 2, name: "Tipologias" }),
			).toBeInTheDocument();
			expect(
				screen.getByText(`Passo ${before.current} de ${before.total}`),
			).toBeInTheDocument();
			expect(screen.getByText("Rascunho restaurado")).toBeInTheDocument();
			await user.click(screen.getByRole("button", { name: "Voltar" }));
			await user.click(screen.getByRole("button", { name: "Voltar" }));
			expect(
				(await screen.findAllByRole("textbox", { name: "Último andar" }))[0],
			).toHaveValue("3");
		});

		test.each(["99", "abc", "0", "-2", "1.5"])(
			"opens the first step on step=%s",
			async (step) => {
				setViewport("phone");
				const { handler } = wizardApi();
				open(handler, `${WIZARD_PATH}?step=${step}`);

				expect(await screen.findByText(/^Passo 1 de \d+$/)).toBeInTheDocument();
				expect(
					screen.getByRole("heading", { level: 2, name: "Torres e andares" }),
				).toBeInTheDocument();
			},
		);

		test("steps back through the Voltar button without leaving an entry that the device's back would step through", async () => {
			setViewport("phone");
			stubApi(signedIn, { api: wizardApi().handler });
			const { router } = renderAt("/projects", { browserHistory: true });
			await act(() =>
				router.navigate({
					to: "/projects/$projectId/structure/new",
					params: { projectId: OBRA.id },
				}),
			);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Áreas comuns");

			await user.click(screen.getByRole("button", { name: "Voltar" }));

			await screen.findByRole("heading", {
				level: 2,
				name: "Torres e andares",
			});
			expect(router.state.location.search).toEqual({});
			act(() => router.history.back());
			expect(await screen.findByText(DISCARD_QUESTION)).toBeInTheDocument();
			expect(router.state.location.pathname).toBe(WIZARD_PATH);
		});

		test("keeps the step out of the draft's key", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Tipologias");

			expect(draftOf()).not.toBeNull();
			const keys = Object.keys(localStorage).filter((key) =>
				key.includes(OBRA.id),
			);
			expect(keys).toEqual([structureDraftKey(signedIn.user.id, OBRA.id)]);
		});

		test("does not ask the structure again when the step changes", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			const { fetchMock } = open(handler);
			await describeTower("3", "01, 04");
			const reads = () =>
				fetchMock.mock.calls.filter(([input]) =>
					String(input).endsWith(`/api/projects/${OBRA.id}/structure`),
				).length;
			const before = reads();

			await toStepOnPhone("Tipologias");

			expect(reads()).toBe(before);
		});

		test("goes to the first step and focuses the field when a step-1 error is found from the preview", async () => {
			setViewport("phone");
			const { handler, sent } = wizardApi();
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Prévia");
			const preview = router.state.location.search;
			const { total } = stepCounter();
			cleanup();
			seedDraft();

			renderAt(`${WIZARD_PATH}?step=${preview.step}`);
			expect(
				await screen.findByText(`Passo ${total} de ${total}`),
			).toBeInTheDocument();
			await user.click(await createButton());

			expect(
				await screen.findByText(`Passo 1 de ${total}`),
			).toBeInTheDocument();
			expect(
				await screen.findByText("Informe o primeiro andar."),
			).toBeInTheDocument();
			await waitFor(() => {
				expect(
					screen.getAllByRole("textbox", { name: "Primeiro andar" })[0],
				).toHaveFocus();
			});
			expect(sent).toHaveLength(0);
		});

		test("travels back through the steps it walked when an error sends the person to the first step, so the device's back leaves the wizard", async () => {
			setViewport("phone");
			stubApi(signedIn, { api: wizardApi().handler });
			const walked = renderAt("/projects", { browserHistory: true });
			await act(() =>
				walked.router.navigate({
					to: "/projects/$projectId/structure/new",
					params: { projectId: OBRA.id },
				}),
			);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Prévia");
			const address = walked.router.state.location.href;
			const { total } = stepCounter();
			cleanup();
			seedDraft();
			const { router } = renderAt(address, { browserHistory: true });
			await screen.findByText(`Passo ${total} de ${total}`);

			await user.click(await createButton());

			await screen.findByText(`Passo 1 de ${total}`);
			await waitFor(() => {
				expect(
					screen.getAllByRole("textbox", { name: "Primeiro andar" })[0],
				).toHaveFocus();
			});
			expect(router.state.location.search).toEqual({});
			act(() => router.history.back());
			expect(await screen.findByText(DISCARD_QUESTION)).toBeInTheDocument();
			expect(router.state.location.pathname).toBe(WIZARD_PATH);
		});

		test("travels back to a middle step when an error found from the preview is there, so the device's back goes to the step before it", async () => {
			setViewport("phone");
			stubApi(signedIn, { api: wizardApi().handler });
			const { router } = renderAt("/projects", { browserHistory: true });
			await act(() =>
				router.navigate({
					to: "/projects/$projectId/structure/new",
					params: { projectId: OBRA.id },
				}),
			);
			await describeTower("2", "01, 04");
			await toStepOnPhone("Tipologias");
			const typologies = stepCounter();
			await chooseFinals(1, "Todos os finais");
			await toStepOnPhone("Prévia");

			await user.click(await createButton());

			await screen.findByText(
				`Passo ${typologies.current} de ${typologies.total}`,
			);
			await waitFor(() => expect(finalsButton(1)).toHaveFocus());
			act(() => router.history.back());
			await screen.findByText(
				`Passo ${typologies.current - 1} de ${typologies.total}`,
			);
			expect(screen.queryByText(DISCARD_QUESTION)).not.toBeInTheDocument();
		});

		test("steps back from a step opened by address without leaving an entry to return to", async () => {
			setViewport("phone");
			stubApi(signedIn, { api: wizardApi().handler });
			const first = renderAt("/projects", { browserHistory: true });
			await act(() =>
				first.router.navigate({
					to: "/projects/$projectId/structure/new",
					params: { projectId: OBRA.id },
				}),
			);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Tipologias");
			const { step } = first.router.state.location.search;
			const before = stepCounter();
			cleanup();
			window.history.replaceState(null, "", "/");
			const { router } = renderAt("/projects", { browserHistory: true });
			await act(() =>
				router.navigate({
					to: "/projects/$projectId/structure/new",
					params: { projectId: OBRA.id },
					search: { step },
				}),
			);
			await screen.findByText(`Passo ${before.current} de ${before.total}`);

			await user.click(screen.getByRole("button", { name: "Voltar" }));
			await screen.findByText(`Passo ${before.current - 1} de ${before.total}`);
			act(() => router.history.back());

			expect(await screen.findByText(DISCARD_QUESTION)).toBeInTheDocument();
			expect(
				screen.getByText(`Passo ${before.current - 1} de ${before.total}`),
			).toBeInTheDocument();
		});
	});

	describe("on the desktop", () => {
		test("never puts the step in the address", async () => {
			const { handler } = wizardApi();
			const { router } = open(handler);
			await describeTower("3", "01, 04");

			expect(router.state.location.search).toEqual({});
			expect(screen.queryByText(/^Passo \d+ de \d+$/)).not.toBeInTheDocument();
		});

		test("ignores the step when it is in the address", async () => {
			const { handler } = wizardApi();
			open(handler, `${WIZARD_PATH}?step=3`);
			await screen.findAllByRole("textbox", { name: "Último andar" });

			expect(screen.queryByText(/^Passo \d+ de \d+$/)).not.toBeInTheDocument();
			for (const title of ["Torres e andares", "Tipologias", "Prévia"]) {
				expect(
					screen.getByRole("heading", { level: 2, name: title }),
				).toBeInTheDocument();
			}
		});
	});

	describe("adding floors", () => {
		test("keeps the tower beside the step and reopens on the same step after a reload", async () => {
			setViewport("phone");
			const { handler, towerB } = scenario({ remaining: 12 });
			const { router } = open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");
			await toStepOnPhone("Prévia");
			const { current, total } = stepCounter();

			expect(router.state.location.search).toEqual({
				tower: towerB.id,
				step: current,
			});
			const address = router.state.location.href;
			cleanup();
			renderAt(address);

			expect(
				await screen.findByText(`Passo ${current} de ${total}`),
			).toBeInTheDocument();
			expect(
				await screen.findByText("Torre B ganha 2 andares e 8 unidades"),
			).toBeInTheDocument();
			expect(draftOf(towerB.id)).not.toBeNull();
		});

		test("goes back one step with the device's back without asking", async () => {
			setViewport("phone");
			const { handler, towerB } = scenario({ remaining: 12 });
			const { router } = open(handler, pathFor(towerB.id));
			await typeInto("Último andar", "12");
			await typeInto("Finais", "01, 04");
			await toStepOnPhone("Tipologias");
			const before = stepCounter();

			act(() => router.history.back());

			await screen.findByText(`Passo ${before.current - 1} de ${before.total}`);
			expect(screen.queryByText(DISCARD_QUESTION)).not.toBeInTheDocument();
			expect(router.state.location.search).toEqual({ tower: towerB.id });
		});
	});
});
