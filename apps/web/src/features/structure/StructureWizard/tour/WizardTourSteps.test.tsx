import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { json } from "@/test/renderApp";
import { stubVisibleLayout } from "@/test/tourLayout";
import type { TourSection } from "./tourStops";
import { useWizardTour } from "./useWizardTour";
import { WizardTour } from "./WizardTour";

const TARGETS = [
	"range",
	"finals",
	"help",
	"preview",
	"area-groups",
	"catalog",
	"rules",
	"adjustments",
	"facade",
	"create",
];

const STEP_TARGETS: Record<TourSection, string[]> = {
	towers: ["range", "finals", "help"],
	areas: ["area-groups"],
	types: ["catalog", "rules"],
	disciplines: ["adjustments"],
	preview: ["facade", "create"],
};

function Harness({
	desktop,
	extending,
	step,
	towers,
	without,
	scoped,
}: {
	desktop: boolean;
	extending: boolean;
	step: TourSection;
	towers: number;
	without?: string;
	scoped?: boolean;
}) {
	const tour = useWizardTour({
		desktop,
		extending,
		towers,
		mobileStep: step,
		checking: false,
	});
	return (
		<>
			{tour.button.visible && (
				<button type="button" ref={tour.button.ref} onClick={tour.button.open}>
					Tutorial
				</button>
			)}
			{desktop && (
				<>
					<section data-tour-section="towers" />
					<section data-tour-section="areas" />
				</>
			)}
			{(scoped ? STEP_TARGETS[step] : TARGETS)
				.filter((target) => target !== without)
				.map((target) => (
					<div key={target} data-tour={target}>
						{target}
					</div>
				))}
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

function stubAccount(seen: string[]) {
	const writes: unknown[] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn((_url: string, init?: RequestInit) => {
			if (init?.method === "PUT") {
				const body = JSON.parse(String(init.body)) as { chapters: string[] };
				writes.push(body);
				seen = [...new Set([...seen, ...body.chapters])];
				return json({ seen });
			}
			return json({ seen });
		}),
	);
	return writes;
}

function renderStep(props: Partial<Parameters<typeof Harness>[0]> = {}) {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<Harness
				desktop={false}
				extending={false}
				step="areas"
				towers={2}
				{...props}
			/>
		</QueryClientProvider>,
	);
}

const stop = (position: number, size: number) =>
	screen.findByRole("dialog", { name: `Tutorial · ${position} de ${size}` });

stubVisibleLayout();

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("the chapters of steps 2 to 5 on a phone", () => {
	it("step 2 opens by itself with one stop, and Entendi saves only that chapter", async () => {
		const user = userEvent.setup();
		const writes = stubAccount(["structure.towers"]);
		renderStep({ step: "areas", towers: 1 });

		expect(await stop(1, 1)).toHaveTextContent(
			"Cada área comum fica na obra ou num andar só.",
		);
		await user.click(screen.getByRole("button", { name: "Entendi" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(writes).toEqual([{ chapters: ["structure.areas"] }]);
	});

	it("step 3 walks the catalog and the rules", async () => {
		const user = userEvent.setup();
		stubAccount(["structure.towers"]);
		renderStep({ step: "types" });

		expect(await stop(1, 2)).toHaveTextContent(
			"Tipologia é a lista de cômodos de um tipo de unidade.",
		);
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		expect(await stop(2, 2)).toHaveTextContent(
			"As regras dizem qual tipologia cada unidade recebe, por final e andar.",
		);
	});

	it("step 4 stops only on Ajustes por local", async () => {
		stubAccount(["structure.towers"]);
		renderStep({ step: "disciplines" });

		expect(await stop(1, 1)).toHaveTextContent(
			"Um local com outras disciplinas, como a garagem, se ajusta aqui.",
		);
	});

	it("step 5 ends on the create button, and not when adding floors", async () => {
		const user = userEvent.setup();
		stubAccount(["structure.towers"]);
		const creating = renderStep({ step: "preview" });

		expect(await stop(1, 2)).toHaveTextContent("Toque num local da prévia");
		await user.click(screen.getByRole("button", { name: "Próximo" }));
		expect(await stop(2, 2)).toHaveTextContent(
			"O rascunho fica guardado até você criar a estrutura.",
		);
		creating.unmount();

		renderStep({ step: "preview", extending: true });
		expect(await stop(1, 1)).toHaveTextContent("Toque num local da prévia");
	});

	it("a chapter seen on the account does not open, and Tutorial shows the step again", async () => {
		const user = userEvent.setup();
		stubAccount(["structure.towers", "structure.types"]);
		renderStep({ step: "types" });
		await waitFor(() => expect(fetch).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(screen.queryByRole("dialog")).toBeNull();

		await user.click(screen.getByRole("button", { name: "Tutorial" }));

		await stop(1, 2);
	});
});

describe("a balloon still scrolling in on a phone", () => {
	function holdTheScrollIn() {
		const frames: FrameRequestCallback[] = [];
		const animation = vi
			.spyOn(globalThis, "requestAnimationFrame")
			.mockImplementation((frame) => frames.push(frame));
		vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
			2000,
		);
		const visible = HTMLElement.prototype.getBoundingClientRect.call(
			document.body,
		);
		vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
			function (this: HTMLElement) {
				const top = this.dataset.tour === "adjustments" ? 1200 : 10;
				return { ...visible, top, y: top, bottom: top + visible.height };
			},
		);
		return () => {
			animation.mockRestore();
			for (const frame of frames.splice(0)) frame(performance.now());
		};
	}

	it.each(["Entendi", "Pular"])(
		"%s tapped before the balloon shows does nothing, and Entendi on the shown balloon closes balloon and veil",
		async (early) => {
			const user = userEvent.setup();
			const writes = stubAccount(["structure.towers"]);
			const finishScrollIn = holdTheScrollIn();
			renderStep({ step: "disciplines" });
			const balloon = await stop(1, 1);
			expect(balloon).not.toBeVisible();

			await user.click(screen.getByRole("button", { name: early }));
			finishScrollIn();

			await waitFor(() => expect(balloon).toBeVisible());
			expect(writes).toEqual([]);
			await user.click(screen.getByRole("button", { name: "Entendi" }));
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
			expect(document.querySelector(".react-joyride__overlay")).toBeNull();
			expect(writes).toEqual([{ chapters: ["structure.disciplines"] }]);
		},
	);
});

describe("the chapters of steps 2 to 4 on a desktop", () => {
	it("opens the next chapter only once its section crosses the middle of the window", async () => {
		stubAccount(["structure.towers"]);
		const visible = HTMLElement.prototype.getBoundingClientRect.call(
			document.body,
		);
		let areasTop = window.innerHeight;
		vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
			function (this: HTMLElement) {
				const top = this.dataset.tourSection === "areas" ? areasTop : 10;
				return { ...visible, top, y: top };
			},
		);
		renderStep({ desktop: true });
		fireEvent.scroll(window);
		await new Promise((resolve) => setTimeout(resolve, 400));
		expect(screen.queryByRole("dialog")).toBeNull();

		areasTop = window.innerHeight / 2 - 1;
		fireEvent.scroll(window);

		expect(await stop(1, 1)).toHaveTextContent(
			"Cada área comum fica na obra, nas torres escolhidas ou num andar só.",
		);
	});
});

describe("the Tutorial button on a desktop", () => {
	const ALL_SEEN = [
		"structure.towers",
		"structure.areas",
		"structure.types",
		"structure.disciplines",
		"structure.preview",
	];

	async function walk(size: number) {
		const user = userEvent.setup();
		const texts: string[] = [];
		for (let position = 1; position <= size; position++) {
			const dialog = await stop(position, size);
			texts.push(dialog.textContent ?? "");
			await user.click(
				screen.getByRole("button", {
					name: position === size ? "Entendi" : "Próximo",
				}),
			);
		}
		return texts;
	}

	it("goes through every chapter in order, seen ones included", async () => {
		const writes = stubAccount(ALL_SEEN);
		renderStep({ desktop: true });
		await userEvent.click(
			await screen.findByRole("button", { name: "Tutorial" }),
		);

		const texts = await walk(9);

		expect(texts[0]).toContain("Cada faixa cria vários andares");
		expect(texts[4]).toContain("Cada área comum fica na obra");
		expect(texts[5]).toContain("Tipologia é a lista de cômodos");
		expect(texts[8]).toContain("O rascunho fica guardado");
		await waitFor(() => expect(writes).toHaveLength(1));
		expect(writes[0]).toEqual({
			chapters: [
				"structure.towers",
				"structure.areas",
				"structure.types",
				"structure.disciplines",
			],
		});
	});

	it("adding floors leaves out the stops that only exist when creating", async () => {
		const writes = stubAccount(["structure.towers"]);
		renderStep({ desktop: true, extending: true });
		await userEvent.click(
			await screen.findByRole("button", { name: "Tutorial" }),
		);

		const texts = await walk(7);

		expect(texts.join(" ")).not.toContain("Cada área comum");
		expect(texts.join(" ")).not.toContain("O rascunho fica guardado");
		await waitFor(() => expect(writes).toHaveLength(1));
		expect(writes[0]).toEqual({
			chapters: [
				"structure.towers",
				"structure.types",
				"structure.disciplines",
			],
		});
	});
});

describe("a stop that can no longer be shown", () => {
	it("creating with the preview over the limit has no facade: the chapter waits instead of saving a partial one", async () => {
		const writes = stubAccount(["structure.towers"]);
		renderStep({ step: "preview", without: "facade" });
		await waitFor(() => expect(fetch).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 100));

		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.queryByRole("button", { name: "Tutorial" })).toBeNull();
		expect(writes).toEqual([]);
	});

	it("reaching a step already seen, the Tutorial button shows that step's chapter", async () => {
		const user = userEvent.setup();
		stubAccount(["structure.towers", "structure.types"]);
		const view = renderStep({ step: "areas", scoped: true });
		await user.click(await screen.findByRole("button", { name: "Entendi" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		view.rerender(
			<QueryClientProvider client={new QueryClient()}>
				<Harness
					desktop={false}
					extending={false}
					step="types"
					towers={2}
					scoped
				/>
			</QueryClientProvider>,
		);
		await user.click(await screen.findByRole("button", { name: "Tutorial" }));

		await stop(1, 2);
	});

	it("adding floors with the preview over the limit has no facade: no chapter and no Tutorial button", async () => {
		const writes = stubAccount(["structure.towers"]);
		renderStep({ step: "preview", extending: true, without: "facade" });
		await waitFor(() => expect(fetch).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 100));

		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.queryByRole("button", { name: "Tutorial" })).toBeNull();
		expect(writes).toEqual([]);
	});

	it("a target that disappears ends the chapter without marking it seen", async () => {
		const user = userEvent.setup();
		const writes = stubAccount(["structure.towers"]);
		renderStep({ step: "preview" });
		await stop(1, 2);
		document
			.querySelector('[data-tour="create"]')
			?.setAttribute("data-tour", "gone");

		await user.click(screen.getByRole("button", { name: "Próximo" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await new Promise((resolve) => setTimeout(resolve, 1500));
		expect(writes).toEqual([]);
	});

	it("leaving the step while a chapter is open ends it without marking it seen", async () => {
		const writes = stubAccount(["structure.towers", "structure.areas"]);
		const view = renderStep({ step: "types" });
		await stop(1, 2);

		view.rerender(
			<QueryClientProvider client={new QueryClient()}>
				<Harness desktop={false} extending={false} step="areas" towers={2} />
			</QueryClientProvider>,
		);

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(writes).toEqual([]);
	});
});
