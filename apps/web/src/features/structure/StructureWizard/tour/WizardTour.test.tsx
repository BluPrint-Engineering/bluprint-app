import { TUTORIAL_CHAPTERS } from "@bluprint/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { json } from "@/test/renderApp";
import { stubVisibleLayout } from "@/test/tourLayout";
import { useWizardTour } from "./useWizardTour";
import { WizardTour } from "./WizardTour";

function Harness({ desktop = false }: { desktop?: boolean }) {
	const tour = useWizardTour({
		desktop,
		extending: false,
		towers: 1,
		mobileStep: "towers",
		checking: false,
	});
	return (
		<>
			<button type="button" ref={tour.button.ref} onClick={tour.button.open}>
				Tutorial
			</button>
			<section data-tour="range">
				Faixa 1
				<input aria-label="Finais" data-tour="finals" />
			</section>
			<span data-tour="help">?</span>
			<aside data-tour="preview">Prévia</aside>
			{tour.run && (
				<WizardTour
					stops={tour.run.stops}
					index={tour.run.index}
					run={tour.run.active}
					desktop={desktop}
					onEvent={tour.onEvent}
				/>
			)}
		</>
	);
}

interface Account {
	seen: string[];
	reads?: "ok" | "fails";
	writes?: "ok" | "fails";
}

function stubAccount(account: Account) {
	const writes: unknown[] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn((_url: string, init?: RequestInit) => {
			if (init?.method === "PUT") {
				writes.push(JSON.parse(String(init.body)));
				if (account.writes === "fails") return json({}, 500);
				const { chapters } = writes.at(-1) as { chapters: string[] };
				account.seen = [...new Set([...account.seen, ...chapters])];
				return json({ seen: account.seen });
			}
			if (account.reads === "fails") return json({}, 500);
			return json({ seen: account.seen });
		}),
	);
	return writes;
}

function renderHarness(
	desktop = false,
	queryClient = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0 } },
	}),
) {
	return render(
		<QueryClientProvider client={queryClient}>
			<Harness desktop={desktop} />
		</QueryClientProvider>,
	);
}

const counter = (position: number, size: number) =>
	screen.findByRole("dialog", { name: `Tutorial · ${position} de ${size}` });

stubVisibleLayout();

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("the chapter of step 1 on a phone", () => {
	it("opens by itself on the first visit with its three stops, focus on Próximo", async () => {
		stubAccount({ seen: [] });
		renderHarness();

		const first = await counter(1, 3);

		expect(first).toHaveTextContent(
			"Cada faixa cria vários andares de uma vez, com os mesmos finais.",
		);
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Próximo" })).toHaveFocus(),
		);
		expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
	});

	it("Próximo and Voltar walk the stops and the last one says Entendi", async () => {
		const user = userEvent.setup();
		stubAccount({ seen: [] });
		renderHarness();

		await counter(1, 3);
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		expect(await counter(2, 3)).toHaveTextContent("01 e 02 no 2º andar");
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		expect(await counter(3, 3)).toHaveTextContent("O ícone ao lado do título");
		await user.click(screen.getByRole("button", { name: "Voltar" }));
		await counter(2, 3);
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		await counter(3, 3);

		expect(screen.getByRole("button", { name: "Entendi" })).toBeVisible();
	});

	it("Entendi marks only this chapter, returns focus to Tutorial and does not open again", async () => {
		const user = userEvent.setup();
		const writes = stubAccount({ seen: [] });
		renderHarness();
		await counter(1, 3);
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		await user.click(screen.getByRole("button", { name: "Próximo" }));

		await user.click(await screen.findByRole("button", { name: "Entendi" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(writes).toEqual([{ chapters: ["structure.towers"] }]);
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Tutorial" })).toHaveFocus(),
		);
	});

	it("a field focused right after Entendi keeps the focus and what is typed in it", async () => {
		const user = userEvent.setup();
		stubAccount({ seen: [] });
		renderHarness();
		await counter(1, 3);
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		const understood = await screen.findByRole("button", { name: "Entendi" });
		await waitFor(() => expect(understood).toHaveFocus());
		const finals = screen.getByLabelText("Finais");
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		try {
			fireEvent.click(understood);
			await act(() => vi.advanceTimersByTimeAsync(0));
			expect(screen.queryByRole("dialog")).toBeNull();
			act(() => finals.focus());
			await act(() => vi.advanceTimersByTimeAsync(1000));
		} finally {
			vi.useRealTimers();
		}

		await user.keyboard("01");

		expect(finals).toHaveFocus();
		expect(finals).toHaveValue("01");
	});

	it("Esc skips the whole tutorial: all five chapters are saved", async () => {
		const user = userEvent.setup();
		const writes = stubAccount({ seen: [] });
		renderHarness();
		await counter(1, 3);

		await user.keyboard("{Escape}");

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(writes).toEqual([{ chapters: [...TUTORIAL_CHAPTERS] }]);
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Tutorial" })).toHaveFocus(),
		);
	});

	it("Pular saves the five chapters too", async () => {
		const user = userEvent.setup();
		const writes = stubAccount({ seen: [] });
		renderHarness();
		await counter(1, 3);

		await user.click(screen.getByRole("button", { name: "Pular" }));

		await waitFor(() => expect(writes).toHaveLength(1));
		expect(writes[0]).toEqual({ chapters: [...TUTORIAL_CHAPTERS] });
	});

	it("the arrow keys move between stops", async () => {
		const user = userEvent.setup();
		stubAccount({ seen: [] });
		renderHarness();
		await counter(1, 3);

		await user.keyboard("{ArrowRight}");
		await counter(2, 3);
		await user.keyboard("{ArrowLeft}");

		await counter(1, 3);
	});

	it("Tab stays inside the balloon", async () => {
		const user = userEvent.setup();
		stubAccount({ seen: [] });
		renderHarness();
		await counter(1, 3);
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Próximo" })).toHaveFocus(),
		);
		const inside = ["Pular", "Próximo"];

		for (let press = 0; press < 5; press++) {
			await user.tab();
			expect(inside).toContain(document.activeElement?.textContent);
		}
	});

	it("a chapter already seen on the account does not open, and the button still shows it", async () => {
		const user = userEvent.setup();
		stubAccount({ seen: ["structure.towers"] });
		renderHarness();
		await waitFor(() => expect(fetch).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(screen.queryByRole("dialog")).toBeNull();

		await user.click(screen.getByRole("button", { name: "Tutorial" }));

		await counter(1, 3);
	});

	it("when the read fails it does not open by itself, and the button still works", async () => {
		const user = userEvent.setup();
		stubAccount({ seen: [], reads: "fails" });
		renderHarness();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(screen.queryByRole("dialog")).toBeNull();

		await user.click(screen.getByRole("button", { name: "Tutorial" }));

		await counter(1, 3);
	});

	it("when the write fails it stays quiet and does not open again in the session", async () => {
		const user = userEvent.setup();
		stubAccount({ seen: [], writes: "fails" });
		const queryClient = new QueryClient({
			defaultOptions: { queries: { retryDelay: 0 } },
		});
		const first = renderHarness(false, queryClient);
		await counter(1, 3);

		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		first.unmount();
		await new Promise((resolve) => setTimeout(resolve, 50));
		renderHarness(false, queryClient);

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("waits for a dialog to close before opening", async () => {
		stubAccount({ seen: [] });
		const blocker = document.createElement("div");
		blocker.setAttribute("role", "dialog");
		document.body.append(blocker);
		renderHarness();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(screen.queryByText(/Tutorial · /)).toBeNull();

		blocker.remove();

		await counter(1, 3);
	});
});

describe("the chapter of step 1 on a desktop", () => {
	it("has a fourth stop, the preview panel", async () => {
		stubAccount({ seen: [] });
		renderHarness(true);

		const first = await counter(1, 4);

		expect(first).toBeVisible();
	});
});
