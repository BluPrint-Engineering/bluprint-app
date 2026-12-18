import type { MovePin, Pin } from "@bluprint/shared";
import { defaultScheduler, notifyManager } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OBRA, pathOf } from "@/test/locationPage";
import { planImageLink } from "@/test/planImageLink";
import {
	general,
	geral,
	kitchen,
	openPlanScreen,
	type PinItem,
	pin,
	plan,
	planRegion,
	plumbing,
	tapPlan,
	unit,
	water,
} from "@/test/planPins";
import { json } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { setViewport } from "@/test/viewport";

const user = userEvent.setup({ delay: null });
const AT = "2026-12-17T11:20:00Z";

const oldGeral = {
	...plan("Planta baixa 901 (rev. 1)", general.id),
	supersededAt: "2026-12-10T12:00:00Z",
	pendingPins: 2,
};

afterEach(() => {
	resetStubsAndToasts();
	vi.restoreAllMocks();
	notifyManager.setScheduler(defaultScheduler);
});

function fullPin(item: PinItem): Pin {
	return {
		...item,
		description: null,
		createdBy: "ana-ribeiro",
		createdAt: AT,
		updatedAt: AT,
		completedBy: null,
		completedAt: null,
		photos: [],
	};
}

function screenWith(
	pins: PinItem[],
	plans = [geral, oldGeral, water],
	summary = OBRA,
	readPlans: () => Promise<Response> | undefined = () => undefined,
) {
	const moves: { pinId: string; body: MovePin }[] = [];
	openPlanScreen(
		{
			plans,
			pins,
			summary,
			writes: (url, init) => {
				const method = init?.method ?? "GET";
				if (url.pathname.endsWith(`/locations/${unit.id}/plans`)) {
					return readPlans();
				}
				const pinId = /\/pins\/([^/]+)(\/move)?$/.exec(url.pathname)?.[1];
				const found = pins.find(({ id }) => id === pinId);
				if (method === "GET") return found && json(fullPin(found));
				if (!found) return undefined;
				const body: MovePin = JSON.parse(String(init?.body));
				moves.push({ pinId: found.id, body });
				Object.assign(found, body);
				return json(fullPin(found));
			},
		},
		`${pathOf(unit.id)}?plan=${geral.id}`,
	);
	return moves;
}

const revisionPins = () => [
	pin(oldGeral, {
		title: "Tomada solta",
		roomId: kitchen.id,
		contractorId: null,
		x: 0.2,
		y: 0.3,
	}),
	pin(oldGeral, {
		title: "Rodapé quebrado",
		roomId: kitchen.id,
		contractorId: null,
		x: 0.7,
		y: 0.5,
	}),
	pin(oldGeral, {
		title: "Pintura feita",
		roomId: kitchen.id,
		contractorId: null,
		status: "completed",
	}),
];

async function openRevisionSheet() {
	await user.click(
		await screen.findByRole("button", {
			name: `Ações da planta ${geral.name}`,
		}),
	);
	await user.click(
		await screen.findByRole("menuitem", { name: /Revisão anterior/ }),
	);
	return screen.findByRole("dialog");
}

describe("#494: the previous revision and Mover", () => {
	it("counts the pending pins left on the previous revision and lists only those", async () => {
		screenWith(revisionPins());
		await user.click(
			await screen.findByRole("button", {
				name: `Ações da planta ${geral.name}`,
			}),
		);
		expect(
			await screen.findByRole("menuitem", { name: /Revisão anterior/ }),
		).toHaveTextContent("2 pendentes");
		await user.click(
			screen.getByRole("menuitem", { name: /Revisão anterior/ }),
		);
		const sheet = await screen.findByRole("dialog");
		const rows = await within(sheet).findAllByRole("listitem");
		expect(
			rows.map(
				(row) => within(row).getByText(/Tomada|Rodapé|Pintura/).textContent,
			),
		).toEqual(["Tomada solta", "Rodapé quebrado"]);
		for (const row of rows) {
			expect(
				within(row).getByRole("button", { name: /^Mover pin/ }),
			).toBeVisible();
		}
	});

	it("shows the row with Ver on top of the pin list and opens the same sheet grouped by revision", async () => {
		screenWith(revisionPins());
		const list = await screen.findByRole("heading", { name: "Pins" });
		const section = list.closest("section");
		if (!section) throw new Error("no pin section");
		expect(
			await within(section).findByText("2 pendentes na revisão anterior"),
		).toBeVisible();
		await user.click(within(section).getByRole("button", { name: "Ver" }));
		const sheet = await screen.findByRole("dialog");
		expect(
			await within(sheet).findByRole("heading", { name: oldGeral.name }),
		).toBeVisible();
		expect(within(sheet).getByText("Guardada em 10/12/2026")).toBeVisible();
		expect(
			within(sheet).getAllByText("Cozinha · Sem empresa")[0],
		).toBeVisible();
		expect(
			within(sheet).getByText("Mover leva o pin para a planta atual."),
		).toBeVisible();
	});

	it("shows the day the revision was saved in the viewer's own time zone", async () => {
		const zone = process.env.TZ;
		process.env.TZ = "America/Sao_Paulo";
		try {
			const late = { ...oldGeral, supersededAt: "2026-12-18T01:23:00Z" };
			screenWith(revisionPins(), [geral, late, water]);
			await user.click(await screen.findByRole("button", { name: "Ver" }));
			expect(await screen.findByText("Guardada em 17/12/2026")).toBeVisible();
		} finally {
			if (zone === undefined) delete process.env.TZ;
			else process.env.TZ = zone;
		}
	});

	it("offers no row and no menu item when the previous revision has nothing pending", async () => {
		const done = { ...oldGeral, pendingPins: 0 };
		screenWith([], [geral, done, water]);
		await screen.findByRole("heading", { name: "Pins" });
		expect(screen.queryByText(/na revisão anterior/)).toBeNull();
		await user.click(
			await screen.findByRole("button", {
				name: `Ações da planta ${geral.name}`,
			}),
		);
		await screen.findByRole("menuitem", { name: "Renomear" });
		expect(
			screen.queryByRole("menuitem", { name: /Revisão anterior/ }),
		).toBeNull();
	});

	it("offers no row in a delivered project", async () => {
		screenWith(revisionPins(), undefined, {
			...OBRA,
			status: "delivered",
		});
		await screen.findByRole("heading", { name: "Pins" });
		expect(screen.queryByRole("button", { name: "Ver" })).toBeNull();
	});

	it("opens the sheet as a centered dialog on a computer", async () => {
		screenWith(revisionPins());
		await user.click(await screen.findByRole("button", { name: "Ver" }));
		await screen.findByRole("dialog");
		expect(document.querySelector('[data-slot="drawer-content"]')).toBeNull();
	});

	it("opens the sheet as a drawer on a phone", async () => {
		setViewport("phone");
		screenWith(revisionPins());
		await user.click(await screen.findByRole("button", { name: "Ver" }));
		await screen.findByRole("dialog");
		expect(
			document.querySelector('[data-slot="drawer-content"]'),
		).not.toBeNull();
	});

	it("hides the item when the plan has no previous revision", async () => {
		screenWith([], [geral, water]);
		await user.click(
			await screen.findByRole("button", {
				name: `Ações da planta ${geral.name}`,
			}),
		);
		await screen.findByRole("menuitem", { name: "Renomear" });
		expect(
			screen.queryByRole("menuitem", { name: /Revisão anterior/ }),
		).toBeNull();
	});

	it("moves a pin to the point tapped on the current plan and undoes it", async () => {
		const pins = revisionPins();
		const [first] = pins;
		if (!first) throw new Error("no pin");
		const moves = screenWith(pins);
		const sheet = await openRevisionSheet();
		await user.click(
			await within(sheet).findByRole("button", {
				name: `Mover pin ${first.number}`,
			}),
		);
		expect(
			await screen.findByRole("heading", { name: `Mover pin ${first.number}` }),
		).toBeVisible();
		expect(screen.getByText(first.title)).toBeVisible();

		await tapPlan(geral.name, 0.25, 0.5);
		await waitFor(() =>
			expect(moves).toEqual([
				{ pinId: first.id, body: { planId: geral.id, x: 0.25, y: 0.5 } },
			]),
		);
		const pinsOnCurrent = () => screen.findByRole("list", { name: "Pins" });
		expect(
			await within(await pinsOnCurrent()).findByText("Tomada solta"),
		).toBeVisible();
		await user.click(await screen.findByRole("button", { name: "Desfazer" }));
		await waitFor(() => expect(screen.queryByText("Tomada solta")).toBeNull());
		await waitFor(() =>
			expect(moves[1]).toEqual({
				pinId: first.id,
				body: { planId: oldGeral.id, x: 0.2, y: 0.3 },
			}),
		);
	});

	it("#596: a failed move puts what happened and what to do on separate lines", async () => {
		const pins = revisionPins();
		const [first] = pins;
		if (!first) throw new Error("no pin");
		openPlanScreen(
			{
				plans: [geral, oldGeral, water],
				pins,
				summary: OBRA,
				writes: (url, init) => {
					if ((init?.method ?? "GET") !== "GET") {
						return Promise.reject(new TypeError("Failed to fetch"));
					}
					const found = pins.find(({ id }) => url.pathname.endsWith(id));
					return found && json(fullPin(found));
				},
			},
			`${pathOf(unit.id)}?plan=${geral.id}`,
		);
		const sheet = await openRevisionSheet();
		await user.click(
			await within(sheet).findByRole("button", {
				name: `Mover pin ${first.number}`,
			}),
		);
		await tapPlan(geral.name, 0.25, 0.5);

		const failure = await screen.findByText(
			"Não foi possível mover o pin. Confira sua conexão e tente de novo.",
		);
		expect(failure.closest("[role=alert]")).not.toBeNull();
		expect(failure.querySelector("[aria-hidden=true]")).toHaveClass("block");
		expect(
			screen.getByRole("heading", { name: `Mover pin ${first.number}` }),
		).toBeVisible();
	});

	it("closes the computer dialog with Fechar and changes no pin", async () => {
		const moves = screenWith(revisionPins());
		const sheet = await openRevisionSheet();
		await user.click(within(sheet).getByRole("button", { name: "Fechar" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(moves).toEqual([]);
	});

	it("leaves a move with Cancelar and writes nothing", async () => {
		const pins = revisionPins();
		const [first] = pins;
		if (!first) throw new Error("no pin");
		const moves = screenWith(pins);
		const sheet = await openRevisionSheet();
		await user.click(
			await within(sheet).findByRole("button", {
				name: `Mover pin ${first.number}`,
			}),
		);
		await user.click(await screen.findByRole("button", { name: "Cancelar" }));
		await tapPlan(geral.name, 0.25, 0.5);
		expect(screen.queryByText(/para mover o pin/)).toBeNull();
		expect(moves).toEqual([]);
	});

	it("offers the discipline plan from the menu of a pin on the General plan and moves it there", async () => {
		const onGeneral = pin(geral, {
			title: "Registro pingando",
			disciplineId: plumbing.id,
			roomId: kitchen.id,
			contractorId: null,
		});
		const moves = screenWith([onGeneral]);
		await user.click(
			await screen.findByRole("button", { name: /Registro pingando/ }),
		);
		await user.click(
			await screen.findByRole("button", {
				name: `Ações do pin ${onGeneral.number}`,
			}),
		);
		const items = await screen.findAllByRole("menuitem");
		expect(items.map((item) => item.textContent)).toContain(
			`Mover para ${water.name}`,
		);
		expect(items.map((item) => item.textContent)).not.toContain(
			`Mover para ${geral.name}`,
		);
		await user.click(
			screen.getByRole("menuitem", { name: `Mover para ${water.name}` }),
		);

		await planRegion(water.name);
		await tapPlan(water.name, 0.6, 0.4);
		await waitFor(() =>
			expect(moves).toEqual([
				{ pinId: onGeneral.id, body: { planId: water.id, x: 0.6, y: 0.4 } },
			]),
		);
		expect(
			await screen.findByText(
				`Pin ${onGeneral.number} movido para ${water.name}.`,
			),
		).toBeVisible();
	});
});

describe("#622: the image of the plan a pin moves to", () => {
	const onGeneral = () =>
		pin(geral, {
			title: "Registro pingando",
			disciplineId: plumbing.id,
			roomId: kitchen.id,
			contractorId: null,
		});
	const drawingOf = (plan: { name: string }) =>
		screen.getByRole("img", { name: `Planta: ${plan.name}` });

	async function moveToWater(moving: PinItem) {
		await user.click(
			await screen.findByRole("button", { name: /Registro pingando/ }),
		);
		await user.click(
			await screen.findByRole("button", {
				name: `Ações do pin ${moving.number}`,
			}),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: `Mover para ${water.name}` }),
		);
		await planRegion(water.name);
		return drawingOf(water);
	}

	async function redrawn(previous: HTMLElement) {
		return waitFor(() => {
			const drawing = drawingOf(water);
			expect(drawing).not.toBe(previous);
			return drawing;
		});
	}

	it("draws it again from the link the plans read again hand out, before the screen hears of that read, and still moves the pin there", async () => {
		const moving = onGeneral();
		const plans = [geral, oldGeral, water];
		const moves = screenWith([moving], plans);
		const first = await moveToWater(moving);
		expect(first).toHaveAttribute("src", water.imageUrl);

		const renewed = {
			...water,
			imageUrl: planImageLink(water.fileId, "20261214T180000Z"),
		};
		plans[2] = renewed;
		notifyManager.setScheduler((notify) => setTimeout(notify, 200));
		fireEvent.error(first);
		const second = await redrawn(first);
		expect(second).toHaveAttribute("src", renewed.imageUrl);

		fireEvent.load(second);
		await tapPlan(water.name, 0.6, 0.4);
		await waitFor(() =>
			expect(moves).toEqual([
				{ pinId: moving.id, body: { planId: water.id, x: 0.6, y: 0.4 } },
			]),
		);
	});

	it("ends the move with the notice when the plans read again no longer hold its plan", async () => {
		const moving = onGeneral();
		const plans = [geral, oldGeral, water];
		const moves = screenWith([moving], plans);
		const first = await moveToWater(moving);

		plans.splice(2, 1);
		fireEvent.error(first);

		expect(
			await screen.findByText(
				"Este pin ou esta planta não está mais no local.",
			),
		).toBeVisible();
		expect(
			screen.queryByRole("heading", { name: `Mover pin ${moving.number}` }),
		).not.toBeInTheDocument();
		await tapPlan(geral.name, 0.6, 0.4);
		expect(moves).toEqual([]);
	});

	it("takes no tap as the pin's new point until the image is drawn again", async () => {
		const moving = onGeneral();
		let release = () => {};
		let hold = false;
		const moves = screenWith([moving], undefined, OBRA, () => {
			if (!hold) return undefined;
			return new Promise((settle) => {
				release = () => settle(json({ items: [geral, oldGeral, water] }));
			});
		});
		const first = await moveToWater(moving);

		hold = true;
		fireEvent.error(first);
		await tapPlan(water.name, 0.1, 0.1);
		release();
		const second = await redrawn(first);
		await tapPlan(water.name, 0.2, 0.2);
		fireEvent.load(second);
		await tapPlan(water.name, 0.6, 0.4);

		await waitFor(() =>
			expect(moves).toEqual([
				{ pinId: moving.id, body: { planId: water.id, x: 0.6, y: 0.4 } },
			]),
		);
	});
});
