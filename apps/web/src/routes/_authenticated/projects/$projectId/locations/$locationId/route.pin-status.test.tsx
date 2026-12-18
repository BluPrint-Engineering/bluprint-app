import {
	type ListedPlan,
	PIN_NOT_FOUND,
	type Pin,
	type PinEvent,
	PROJECT_DELIVERED,
	type ProjectAccessRole,
	type Room,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { planFile } from "@/test/planImageLink";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	problem,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";

const plumbing = {
	...catalogDiscipline("Hidráulica", { type: "base" }),
	color: "#2563EB",
};
const general = catalogDiscipline("Geral", { type: "general" });
const unit = nth(ninth.units, 0);
const bathroom: Room = {
	id: nextId(),
	name: "Banheiro",
	typologyRoomId: null,
	renamed: false,
};
const plan: ListedPlan = {
	id: nextId(),
	locationId: unit.id,
	disciplineId: general.id,
	...planFile(),
	width: 800,
	height: 600,
	name: "Planta baixa 901",
	uploadedBy: signedIn.user.id,
	uploadedAt: "2026-01-01T00:00:00.000Z",
	supersededAt: null,
	pendingPins: 2,
};
const OTHER_PERSON = "u2";
const delivered = project(3, "admin", "delivered");

function pinOf(number: number, title: string, photos: number): Pin {
	return {
		id: nextId(),
		projectId: OBRA.id,
		planId: plan.id,
		locationId: unit.id,
		number,
		disciplineId: plumbing.id,
		roomId: bathroom.id,
		contractorId: null,
		title,
		description: null,
		x: 0.2 * number,
		y: 0.3,
		status: "pending",
		createdBy: OTHER_PERSON,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		completedBy: null,
		completedAt: null,
		photos: Array.from({ length: photos }, (_, position) => ({
			id: nextId(),
			fileId: nextId(),
			thumbnailId: nextId(),
			position,
		})),
	};
}

function eventOf(type: PinEvent["type"], text: string | null): PinEvent {
	return {
		id: nextId(),
		type,
		authorId: OTHER_PERSON,
		authorName: "Paula Rocha",
		authorImage: null,
		occurredAt: "2026-01-02T00:00:00.000Z",
		text,
	};
}

interface Site {
	pins: Pin[];
	events: PinEvent[];
	summary: typeof OBRA;
	refuse?: (url: URL, method: string) => Promise<Response> | undefined;
}

function listItem({ photos, ...pin }: Pin) {
	return {
		id: pin.id,
		projectId: pin.projectId,
		planId: pin.planId,
		locationId: pin.locationId,
		number: pin.number,
		disciplineId: pin.disciplineId,
		roomId: pin.roomId,
		contractorId: pin.contractorId,
		title: pin.title,
		x: pin.x,
		y: pin.y,
		status: pin.status,
		photoCount: photos.length,
	};
}

function pinApi(site: Site): ApiHandler {
	const base = `/api/projects/${OBRA.id}`;
	return (url, init) => {
		const method = init?.method ?? "GET";
		const refused = site.refuse?.(url, method);
		if (refused) return refused;
		if (url.pathname === `${base}/plans/${plan.id}/pins`) {
			return json({ items: site.pins.map(listItem) });
		}
		const [, pinId, action] =
			/^\/api\/projects\/[^/]+\/pins\/([^/]+)(?:\/(\w+))?$/.exec(
				url.pathname,
			) ?? [];
		if (!pinId) return undefined;
		const pin = site.pins.find(({ id }) => id === pinId);
		if (!pin) return problem(404, PIN_NOT_FOUND);
		if (action === "complete" || action === "reopen") {
			pin.status = action === "complete" ? "completed" : "pending";
			return json(pin);
		}
		if (action === "events") return json({ items: site.events });
		if (method === "DELETE") {
			site.pins = site.pins.filter(({ id }) => id !== pinId);
			return Promise.resolve(new Response(null, { status: 204 }));
		}
		return json(pin);
	};
}

function openPlan(
	site: Partial<Site> & { role?: ProjectAccessRole; delivered?: boolean },
) {
	const full: Site = {
		pins: site.pins ?? [
			pinOf(1, "Registro do chuveiro pingando", 2),
			pinOf(2, "Tomada sem espelho", 0),
		],
		events: site.events ?? [],
		summary: {
			...project(
				3,
				site.role ?? "admin",
				site.delivered ? "delivered" : "active",
			),
			name: OBRA.name,
		},
		...(site.refuse ? { refuse: site.refuse } : {}),
	};
	const base = `/api/projects/${OBRA.id}`;
	const { fetchMock } = stubApi(signedIn, {
		api: combine(
			pinApi(full),
			(url) => {
				if (url.pathname === `${base}/disciplines`) {
					return json({ items: [general, plumbing] });
				}
				if (url.pathname === `${base}/contractors`) return json({ items: [] });
				if (url.pathname === `${base}/locations/${unit.id}/plans`) {
					return json({ items: [plan] });
				}
				return undefined;
			},
			api(several, full.summary, {
				[unit.id]: {
					rooms: [bathroom],
					disciplines: [
						{ id: plumbing.id, name: plumbing.name, applies: true },
					],
				},
			}),
		),
	});
	renderAt(pathOf(unit.id));
	const sent = (method: string, path: RegExp) =>
		fetchMock.mock.calls.filter(
			([input, init]) =>
				((init as RequestInit | undefined)?.method ?? "GET") === method &&
				path.test(String(input)),
		);
	return { site: full, sent };
}

const pinList = () => screen.findByRole("list", { name: "Pins" });
const planRegion = () =>
	screen.getByRole("region", { name: `Planta: ${plan.name}` });
const user = () => userEvent.setup({ delay: null });

async function cardOf(title: string) {
	const cards = within(await pinList()).getAllByRole("listitem");
	const found = cards.find((card) => within(card).queryByText(title));
	if (!found) throw new Error(`No pin card titled "${title}".`);
	return found;
}

async function openDetail(title: string, number: number) {
	const clicks = user();
	await clicks.click(
		await screen.findByRole("button", { name: new RegExp(title) }),
	);
	return {
		clicks,
		detail: screen.getByRole("region", { name: `Pin ${number}` }),
	};
}

afterEach(resetStubsAndToasts);

describe("#492: complete and reopen a pin", () => {
	it("completes a pin from its card, takes it off Pendentes and the plan, and Desfazer brings it back", async () => {
		const { sent } = openPlan({});
		const clicks = user();
		await clicks.click(
			within(await cardOf("Tomada sem espelho")).getByRole("button", {
				name: "Concluir pin 2",
			}),
		);
		expect(await screen.findByText("Pin 2 concluído.")).toBeVisible();
		await waitFor(() =>
			expect(
				within(planRegion()).queryByRole("img", { name: /^Pin 2/ }),
			).toBeNull(),
		);
		expect(
			within(await pinList()).queryByText("Tomada sem espelho"),
		).toBeNull();
		expect(sent("POST", /\/pins\/[^/]+\/complete$/)).toHaveLength(1);

		await clicks.click(screen.getByRole("button", { name: "Desfazer" }));
		expect(
			await within(await pinList()).findByText("Tomada sem espelho"),
		).toBeVisible();
		expect(
			within(planRegion()).getByRole("img", { name: "Pin 2" }),
		).toBeVisible();
		expect(sent("POST", /\/pins\/[^/]+\/reopen$/)).toHaveLength(1);
	});

	it("completes and reopens from the detail, the badge, the button and the marker following", async () => {
		openPlan({});
		const { clicks, detail } = await openDetail("Registro do chuveiro", 1);
		await clicks.click(
			within(detail).getByRole("button", { name: "Concluir" }),
		);
		expect(await within(detail).findByText("Concluído")).toBeVisible();
		expect(await screen.findByText("Pin 1 concluído.")).toBeVisible();
		expect(
			within(planRegion()).getByRole("img", {
				name: "Pin 1, concluído, selecionado",
			}),
		).toBeVisible();

		await clicks.click(within(detail).getByRole("button", { name: "Reabrir" }));
		expect(await within(detail).findByText("Pendente")).toBeVisible();
		await waitFor(() =>
			expect(screen.queryByText("Pin 1 concluído.")).toBeNull(),
		);
		expect(
			within(detail).getByRole("button", { name: "Concluir" }),
		).toBeVisible();
		expect(
			within(planRegion()).getByRole("img", { name: "Pin 1, selecionado" }),
		).toBeVisible();
	});

	it("says the pin is gone and reads the list again when the API no longer has it", async () => {
		const { site } = openPlan({
			refuse: (url) => {
				if (!url.pathname.endsWith("/complete")) return undefined;
				site.pins = site.pins.filter(({ number }) => number !== 2);
				return problem(404, PIN_NOT_FOUND);
			},
		});
		await user().click(
			within(await cardOf("Tomada sem espelho")).getByRole("button", {
				name: "Concluir pin 2",
			}),
		);
		expect(
			await screen.findByText("Este pin não está mais na planta."),
		).toBeVisible();
		await waitFor(async () =>
			expect(
				within(await pinList()).queryByText("Tomada sem espelho"),
			).toBeNull(),
		);
	});

	it("says the project was delivered and drops the actions when the API refuses for that", async () => {
		const { site } = openPlan({
			refuse: (url) => {
				if (!url.pathname.endsWith("/complete")) return undefined;
				site.summary.status = "delivered";
				site.summary.delivery = delivered.delivery;
				return problem(409, PROJECT_DELIVERED);
			},
		});
		await user().click(
			within(await cardOf("Tomada sem espelho")).getByRole("button", {
				name: "Concluir pin 2",
			}),
		);
		expect(
			await screen.findByText(
				"A obra foi entregue: os pins não podem mais ser alterados.",
			),
		).toBeVisible();
		await waitFor(() =>
			expect(screen.queryByRole("button", { name: /^Concluir/ })).toBeNull(),
		);
	});

	it("offers no Concluir, Reabrir or pin menu on a delivered project", async () => {
		openPlan({ delivered: true });
		await cardOf("Tomada sem espelho");
		expect(screen.queryByRole("button", { name: /^Concluir/ })).toBeNull();
		const { detail } = await openDetail("Registro do chuveiro", 1);
		expect(
			within(detail).queryByRole("button", {
				name: /Concluir|Reabrir|Ações do pin/,
			}),
		).toBeNull();
	});
});

describe("#492: delete a pin", () => {
	it.each<[string, ProjectAccessRole, string]>([
		["an admin on another person's pin", "admin", OTHER_PERSON],
		["a manager on another person's pin", "manager", OTHER_PERSON],
		["an assistant on their own pin", "assistant", signedIn.user.id],
	])("offers Excluir pin to %s", async (_who, role, author) => {
		const pin = pinOf(1, "Registro do chuveiro pingando", 2);
		pin.createdBy = author;
		openPlan({ role, pins: [pin] });
		const { clicks, detail } = await openDetail("Registro do chuveiro", 1);
		await clicks.click(
			within(detail).getByRole("button", { name: "Ações do pin 1" }),
		);
		const item = await screen.findByRole("menuitem", { name: "Excluir pin" });
		expect(item).not.toHaveAttribute("aria-disabled");
	});

	it("shows an assistant the lock on another person's pin", async () => {
		openPlan({ role: "assistant" });
		const { clicks, detail } = await openDetail("Registro do chuveiro", 1);
		await clicks.click(
			within(detail).getByRole("button", { name: "Ações do pin 1" }),
		);
		const item = await screen.findByRole("menuitem", {
			name: "Só o autor ou o gerente exclui",
		});
		expect(item).toHaveAttribute("aria-disabled", "true");
		expect(screen.queryByRole("menuitem", { name: "Excluir pin" })).toBeNull();
	});

	it("counts the photos and comments that go with the pin, keeps it on Cancelar and deletes it on Excluir pin", async () => {
		const { sent } = openPlan({
			events: [
				eventOf("comment", "O encanador passa na sexta."),
				eventOf("completed", null),
				eventOf("reopened", null),
			],
		});
		const { clicks, detail } = await openDetail("Registro do chuveiro", 1);
		const remove = async () => {
			await clicks.click(
				within(detail).getByRole("button", { name: "Ações do pin 1" }),
			);
			await clicks.click(
				await screen.findByRole("menuitem", { name: "Excluir pin" }),
			);
			return screen.findByRole("alertdialog", { name: "Excluir o pin 1?" });
		};
		const confirm = await remove();
		expect(
			await within(confirm).findByText("2 fotos e 1 comentário saem junto."),
		).toBeVisible();
		await clicks.click(
			within(confirm).getByRole("button", { name: "Cancelar" }),
		);
		await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
		expect(sent("DELETE", /\/pins\//)).toHaveLength(0);
		expect(detail).toBeVisible();

		await clicks.click(
			within(await remove()).getByRole("button", { name: "Excluir pin" }),
		);
		expect(await screen.findByText("Pin 1 excluído.")).toBeVisible();
		expect(await screen.findByRole("heading", { name: "Pins" })).toBeVisible();
		await waitFor(async () =>
			expect(
				within(await pinList()).queryByText("Registro do chuveiro pingando"),
			).toBeNull(),
		);
		expect(
			within(planRegion()).queryByRole("img", { name: /^Pin 1/ }),
		).toBeNull();
		expect(sent("DELETE", /\/pins\//)).toHaveLength(1);
	});

	it("keeps the confirmation open with the failure when the delete does not go through", async () => {
		openPlan({
			refuse: (_url, method) =>
				method === "DELETE"
					? json({ type: "about:blank", title: "Error", status: 500 }, 500)
					: undefined,
		});
		const { clicks, detail } = await openDetail("Registro do chuveiro", 1);
		await clicks.click(
			within(detail).getByRole("button", { name: "Ações do pin 1" }),
		);
		await clicks.click(
			await screen.findByRole("menuitem", { name: "Excluir pin" }),
		);
		const confirm = await screen.findByRole("alertdialog", {
			name: "Excluir o pin 1?",
		});
		await clicks.click(
			within(confirm).getByRole("button", { name: "Excluir pin" }),
		);
		expect(
			await within(confirm).findByText(
				"Não foi possível excluir o pin. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();
		expect(detail).toBeVisible();
	});
});
