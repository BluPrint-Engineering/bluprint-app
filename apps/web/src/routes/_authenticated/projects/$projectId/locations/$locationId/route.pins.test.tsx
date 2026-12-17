import type { Contractor, Discipline, Plan, Room } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";

const general = catalogDiscipline("Geral", { type: "general" });
const plumbing = {
	...catalogDiscipline("Hidráulica", { type: "base" }),
	color: "#2563EB",
};
const electric = {
	...catalogDiscipline("Elétrica", { type: "base" }),
	color: "#D97706",
};
const catalog: Discipline[] = [general, plumbing, electric];
const unit = nth(ninth.units, 0);

function room(name: string): Room {
	return { id: nextId(), name, typologyRoomId: nextId(), renamed: false };
}
const [living, kitchen, bathroom] = [
	room("Sala"),
	room("Cozinha"),
	room("Banheiro social"),
];

function contractor(name: string, disciplineId: string): Contractor {
	return {
		id: nextId(),
		name,
		active: true,
		deactivatedAt: null,
		deactivatedBy: null,
		disciplineIds: [disciplineId],
		pendingPins: 0,
	};
}
const wack = contractor("Wack Hidráulica", plumbing.id);
const luz = contractor("Luz Forte Elétrica", electric.id);

function plan(name: string, disciplineId: string): Plan {
	return {
		id: nextId(),
		locationId: unit.id,
		disciplineId,
		fileId: nextId(),
		width: 1600,
		height: 1131,
		name,
		uploadedBy: "ana-ribeiro",
		uploadedAt: "2026-12-14T17:30:00Z",
		supersededAt: null,
		pendingPins: 0,
	};
}

let pinNumber = 0;
function pin(
	onPlan: Plan,
	fields: {
		title: string;
		disciplineId?: string;
		roomId: string | null;
		contractorId: string | null;
		photoCount?: number;
		status?: "pending" | "completed";
	},
) {
	return {
		id: nextId(),
		projectId: OBRA.id,
		planId: onPlan.id,
		locationId: unit.id,
		number: ++pinNumber,
		disciplineId: fields.disciplineId ?? onPlan.disciplineId,
		roomId: fields.roomId,
		contractorId: fields.contractorId,
		title: fields.title,
		x: 0.4,
		y: 0.6,
		status: fields.status ?? "pending",
		photoCount: fields.photoCount ?? 1,
	};
}
type PinItem = ReturnType<typeof pin>;

const geral = plan("Planta baixa 901", general.id);
const water = plan("Hidráulica 901", plumbing.id);
const power = plan("Elétrica 901", electric.id);

type Read = "pins" | "contractors";

function open(
	plans: Plan[],
	pins: PinItem[],
	reads: Partial<Record<Read, () => Promise<Response>>> = {},
) {
	stubApi(signedIn, {
		api: combine(
			(url) => {
				const base = `/api/projects/${OBRA.id}`;
				if (url.pathname === `${base}/disciplines`)
					return json({ items: catalog });
				if (url.pathname === `${base}/contractors`)
					return reads.contractors?.() ?? json({ items: [wack, luz] });
				if (url.pathname === `${base}/locations/${unit.id}/plans`)
					return json({ items: plans });
				const onPlan = /\/plans\/([^/]+)\/pins$/.exec(url.pathname)?.[1];
				if (onPlan) {
					if (reads.pins) return reads.pins();
					const everyStatus = url.searchParams.get("status") === "all";
					return json({
						items: pins.filter(
							(p) =>
								p.planId === onPlan && (everyStatus || p.status === "pending"),
						),
					});
				}
			},
			api(several, OBRA, {
				[unit.id]: {
					rooms: [living, kitchen, bathroom],
					disciplines: [plumbing, electric].map(({ id, name }) => ({
						id,
						name,
						applies: true,
					})),
				},
			}),
		),
	});
	renderAt(pathOf(unit.id));
}

const pinList = () => screen.findByRole("list", { name: "Pins" });
const cards = async () => within(await pinList()).getAllByRole("listitem");
const card = async (title: string) => {
	const found = (await cards()).find((item) => within(item).queryByText(title));
	if (!found) throw new Error(`No pin card titled "${title}".`);
	return found;
};

describe("#489: pins on the plan and in the list", () => {
	const leak = pin(geral, {
		title: "Registro do chuveiro pingando",
		disciplineId: plumbing.id,
		roomId: bathroom.id,
		contractorId: wack.id,
		photoCount: 2,
	});
	const socket = pin(geral, {
		title: "Interruptor invertido",
		disciplineId: electric.id,
		roomId: living.id,
		contractorId: luz.id,
		status: "completed",
	});
	const drain = pin(geral, {
		title: "Ralo sem caimento",
		disciplineId: plumbing.id,
		roomId: kitchen.id,
		contractorId: null,
	});
	const siphon = pin(water, {
		title: "Vazamento no sifão da pia",
		roomId: kitchen.id,
		contractorId: wack.id,
	});
	const all = [leak, socket, drain, siphon];

	it("opens on Pendentes with both counts, listing and drawing only the pending pins of the chosen plan", async () => {
		open([geral, water], all);
		expect(
			await screen.findByRole("radio", { name: "Pendentes 2" }),
		).toBeChecked();
		expect(screen.getByRole("radio", { name: "Todos 3" })).not.toBeChecked();
		expect(
			(await cards()).map((item) =>
				within(item).getByRole("img").getAttribute("aria-label"),
			),
		).toEqual(["Pin 1", "Pin 3"]);
		const drawn = within(
			screen.getByRole("region", { name: "Planta: Planta baixa 901" }),
		);
		expect(
			drawn
				.getAllByRole("img", { name: /^Pin / })
				.map((m) => m.getAttribute("aria-label")),
		).toEqual(["Pin 1", "Pin 3"]);
		expect(screen.queryByText("Interruptor invertido")).not.toBeInTheDocument();
		expect(
			screen.queryByText("Vazamento no sifão da pia"),
		).not.toBeInTheDocument();
	});

	it("shows every pin under Todos, the completed one last, in gray with Concluído and the finished marker", async () => {
		open([geral, water], all);
		await userEvent.click(
			await screen.findByRole("radio", { name: "Todos 3" }),
		);
		expect(screen.getByRole("radio", { name: "Todos 3" })).toBeChecked();
		expect(
			(await cards()).map((item) =>
				within(item).getByRole("img").getAttribute("aria-label"),
			),
		).toEqual(["Pin 1", "Pin 3", "Pin 2, concluído"]);
		const finished = await card("Interruptor invertido");
		expect(within(finished).getByText("Concluído")).toBeVisible();
		expect(within(finished).getByText("Interruptor invertido")).toHaveClass(
			"text-muted-foreground",
		);
		expect(
			within(await card("Ralo sem caimento")).queryByText("Concluído"),
		).not.toBeInTheDocument();
		expect(
			within(
				screen.getByRole("region", { name: "Planta: Planta baixa 901" }),
			).getByRole("img", { name: "Pin 2, concluído" }),
		).toBeInTheDocument();
	});

	it("writes room, discipline and company under the title on Geral, Sem empresa without one, and the photo count", async () => {
		open([geral, water], all);
		const leakCard = await card("Registro do chuveiro pingando");
		expect(
			within(leakCard).getByText(
				"Banheiro social · Hidráulica · Wack Hidráulica",
			),
		).toBeVisible();
		expect(leakCard).toHaveTextContent("2 fotos");
		const drainCard = await card("Ralo sem caimento");
		expect(
			within(drainCard).getByText("Cozinha · Hidráulica · Sem empresa"),
		).toBeVisible();
		expect(drainCard).toHaveTextContent("1 foto");
		expect(within(drainCard).getByText("Ralo sem caimento")).toHaveClass(
			"truncate",
		);
	});

	it("follows the chosen plan, without repeating the discipline on a discipline plan", async () => {
		open([geral, water], all);
		await card("Registro do chuveiro pingando");
		await userEvent.click(screen.getByRole("button", { name: /^Hidráulica/ }));
		await screen.findByRole("img", { name: "Planta: Hidráulica 901" });
		expect(
			await screen.findByRole("radio", { name: "Pendentes 1" }),
		).toBeChecked();
		const only = await card("Vazamento no sifão da pia");
		expect(await cards()).toHaveLength(1);
		expect(within(only).getByText("Cozinha · Wack Hidráulica")).toBeVisible();
		expect(
			screen.queryByText("Registro do chuveiro pingando"),
		).not.toBeInTheDocument();
	});

	it("says the plan has no pin, and that none is pending when all are completed", async () => {
		const done = pin(water, {
			title: "Válvula trocada",
			roomId: kitchen.id,
			contractorId: wack.id,
			status: "completed",
		});
		open([geral, water, power], [done]);
		expect(await screen.findByText("Nenhum pin nesta planta")).toBeVisible();
		await userEvent.click(screen.getByRole("button", { name: /^Hidráulica/ }));
		expect(await screen.findByText("Nenhum pin pendente")).toBeVisible();
		await userEvent.click(screen.getByRole("radio", { name: "Todos 1" }));
		expect(await card("Válvula trocada")).toBeVisible();
	});

	it("paints each pin on the Geral plan in its own discipline's color", async () => {
		const outlet = pin(geral, {
			title: "Tomada sem espelho",
			disciplineId: electric.id,
			roomId: living.id,
			contractorId: luz.id,
		});
		open([geral], [leak, outlet]);
		await card("Tomada sem espelho");
		const drawn = within(
			screen.getByRole("region", { name: "Planta: Planta baixa 901" }),
		);
		const fill = (name: string) =>
			drawn
				.getByRole("img", { name })
				.querySelector("path")
				?.getAttribute("fill");
		expect(fill(`Pin ${leak.number}`)).toBe("#2563EB");
		expect(fill(`Pin ${outlet.number}`)).toBe("#D97706");
	});

	it.each([
		["pins", () => json({ items: [leak] })],
		["contractors", () => json({ items: [wack, luz] })],
	] as const)(
		"keeps the plan in view and offers Tentar de novo when the %s cannot be read",
		async (read, answer) => {
			let attempts = 0;
			open([geral], [leak], {
				[read]: () => {
					attempts += 1;
					return attempts > 4 ? answer() : problem(500, "INTERNAL_ERROR");
				},
			});
			expect(
				await screen.findByText("Não foi possível carregar os pins"),
			).toBeVisible();
			const drawn = screen.getByRole("region", {
				name: "Planta: Planta baixa 901",
			});
			expect(
				within(drawn).getByRole("img", { name: "Planta: Planta baixa 901" }),
			).toBeVisible();
			expect(
				within(drawn).queryByRole("img", { name: /^Pin / }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("list", { name: "Pins" }),
			).not.toBeInTheDocument();
			await userEvent.click(
				screen.getByRole("button", { name: "Tentar de novo" }),
			);
			expect(
				within(await card("Registro do chuveiro pingando")).getByText(
					"Banheiro social · Hidráulica · Wack Hidráulica",
				),
			).toBeVisible();
		},
	);
});
