import type { Pin, Plan, Room } from "@bluprint/shared";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rememberFailedSubmission } from "@/features/auth";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";

const plumbing = {
	...catalogDiscipline("Hidráulica", { type: "base" }),
	color: "#2563EB",
};
const general = catalogDiscipline("Geral", { type: "general" });
const unit = nth(ninth.units, 0);
const sala: Room = {
	id: nextId(),
	name: "Sala",
	typologyRoomId: null,
	renamed: false,
};
const plan: Plan = {
	id: nextId(),
	locationId: unit.id,
	disciplineId: general.id,
	fileId: nextId(),
	width: 800,
	height: 600,
	name: "Planta baixa 901",
	uploadedBy: signedIn.user.id,
	uploadedAt: "2026-01-01T00:00:00.000Z",
	supersededAt: null,
	pendingPins: 1,
};

function pinOf(): Pin {
	return {
		id: nextId(),
		projectId: OBRA.id,
		planId: plan.id,
		locationId: unit.id,
		number: 1,
		disciplineId: plumbing.id,
		roomId: sala.id,
		contractorId: null,
		title: "Registro pingando",
		description: "Goteira no registro",
		x: 0.42,
		y: 0.3,
		status: "pending",
		createdBy: signedIn.user.id,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		completedBy: null,
		completedAt: null,
		photos: [
			{
				id: nextId(),
				fileId: nextId(),
				thumbnailId: nextId(),
				position: 0,
			},
		],
	};
}

function summaryOf(pin: Pin) {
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
		photoCount: pin.photos.length,
	};
}

function open(
	pin: Pin,
	{ failPin = false, also = [] }: { failPin?: boolean; also?: Pin[] } = {},
) {
	const base = `/api/projects/${OBRA.id}`;
	const all = [pin, ...also];
	const stub = stubApi(signedIn, {
		api: combine(
			(url, init) => {
				if (url.pathname === `${base}/disciplines`) {
					return json({ items: [general, plumbing] });
				}
				if (url.pathname === `${base}/contractors`) return json({ items: [] });
				if (url.pathname === `${base}/locations/${unit.id}/plans`) {
					return json({ items: [plan] });
				}
				if (url.pathname === `${base}/plans/${plan.id}/pins`) {
					return json({ items: all.map(summaryOf) });
				}
				const read = all.find(
					({ id }) => url.pathname === `${base}/pins/${id}`,
				);
				if (read && init?.method === "PATCH") {
					const body = JSON.parse(String(init.body)) as Partial<Pin>;
					Object.assign(read, body, { title: body.title ?? read.title });
					return json(read);
				}
				if (read) {
					return failPin && read === pin
						? json({ type: "about:blank", title: "Error", status: 500 }, 500)
						: json(read);
				}
				return undefined;
			},
			api(several, OBRA, {
				[unit.id]: {
					rooms: [sala],
					disciplines: [
						{ id: plumbing.id, name: plumbing.name, applies: true },
					],
				},
			}),
		),
	});
	renderAt(pathOf(unit.id));
	return stub;
}

async function openDetail(title: string) {
	const user = userEvent.setup({ delay: null });
	await user.click(
		await screen.findByRole("button", { name: new RegExp(title) }),
	);
	return user;
}

const KEPT_TITLE = "Registro trocado";

function keepEdit(pin: Pin) {
	rememberFailedSubmission({
		accountId: signedIn.user.id,
		path: pathOf(unit.id),
		kind: "update-pin",
		variables: {
			pinId: pin.id,
			title: KEPT_TITLE,
			description: pin.description,
			roomId: pin.roomId,
			contractorId: pin.contractorId,
		},
	});
}

function tapMarker(pin: Pin) {
	const image = screen.getByAltText(`Planta: ${plan.name}`);
	const box = { left: 0, top: 0, width: 800, height: 600 };
	vi.spyOn(
		image.parentElement as HTMLElement,
		"getBoundingClientRect",
	).mockReturnValue({
		...box,
		x: 0,
		y: 0,
		right: box.width,
		bottom: box.height,
		toJSON: () => ({}),
	});
	fireEvent.click(image, {
		clientX: pin.x * box.width,
		clientY: pin.y * box.height,
	});
}

async function expectNothingOpen() {
	expect(await screen.findByRole("heading", { name: "Pins" })).toBeVisible();
	expect(screen.queryByRole("textbox", { name: "Título" })).toBeNull();
}

afterEach(() => {
	vi.unstubAllGlobals();
	localStorage.clear();
});

describe("#491: pin detail and edit", () => {
	it("replaces the list with the pin and rings the marker", async () => {
		const pin = pinOf();
		open(pin);
		await openDetail(pin.title);
		const detail = screen.getByRole("region", { name: `Pin ${pin.number}` });
		expect(within(detail).getByText(pin.description ?? "")).toBeVisible();
		expect(within(detail).getByRole("img", { name: "Foto 1" })).toBeVisible();
		expect(
			within(detail).getByRole("img", { name: "Foto 1" }).closest("button, a"),
		).toBeNull();
		expect(within(detail).getByText("Sala")).toBeVisible();
		expect(within(detail).getByText("Hidráulica")).toBeVisible();
		expect(within(detail).getByText("Sem empresa")).toBeVisible();
		expect(within(detail).getByText(plan.name)).toBeVisible();
		expect(screen.queryByRole("heading", { name: "Pins" })).toBeNull();
		expect(screen.getByRole("button", { name: "Pins" })).toBeVisible();
		const planRegion = screen.getByRole("region", {
			name: `Planta: ${plan.name}`,
		});
		expect(
			within(planRegion).getByRole("img", {
				name: `Pin ${pin.number}, selecionado`,
			}),
		).toBeVisible();
		expect(planRegion.className).toContain("max-md:[--plan-pad-x:0px]");
	});

	it("keeps an empty title on the form and does not save it", async () => {
		const pin = pinOf();
		const { fetchMock } = open(pin);
		const user = await openDetail(pin.title);
		await user.click(screen.getByRole("button", { name: "Editar" }));
		const title = await screen.findByRole("textbox", { name: "Título" });
		await user.clear(title);
		await user.click(screen.getByRole("button", { name: "Salvar" }));
		expect(screen.getByText("Dê um título ao pin.")).toBeVisible();
		expect(
			screen.getByRole("heading", { name: `Editar pin ${pin.number}` }),
		).toBeVisible();
		const saved = fetchMock.mock.calls.filter(
			([, init]) => (init as RequestInit | undefined)?.method === "PATCH",
		);
		expect(saved).toEqual([]);
	});

	it("locks discipline and position, and saves only the editable fields", async () => {
		const pin = pinOf();
		const { fetchMock } = open(pin);
		const user = await openDetail(pin.title);
		await user.click(screen.getByRole("button", { name: "Editar" }));
		expect(
			await screen.findByRole("heading", { name: `Editar pin ${pin.number}` }),
		).toBeVisible();
		expect(
			screen.queryByRole("combobox", { name: /Disciplina|Posição/ }),
		).toBeNull();
		expect(
			screen.queryByRole("textbox", { name: /Disciplina|Posição/ }),
		).toBeNull();
		const edit = screen.getByRole("region", {
			name: `Editar pin ${pin.number}`,
		});
		expect(
			within(edit)
				.getAllByRole("term")
				.map((term) => term.textContent),
		).toEqual(["Disciplina", "Posição"]);
		expect(within(edit).getByText("Travada na planta")).toBeVisible();
		await user.clear(screen.getByRole("textbox", { name: "Título" }));
		await user.type(
			screen.getByRole("textbox", { name: "Título" }),
			"Registro trocado",
		);
		await user.click(screen.getByRole("button", { name: "Salvar" }));
		expect(
			await screen.findByRole("heading", { name: `Pin ${pin.number}` }),
		).toBeVisible();
		expect(screen.getByText("Registro trocado")).toBeVisible();
		const patch = fetchMock.mock.calls.find(
			([, init]) => (init as RequestInit | undefined)?.method === "PATCH",
		);
		if (!patch) throw new Error("no save");
		const sent = patch[1] as RequestInit;
		const body = JSON.parse(String(sent.body)) as Record<string, unknown>;
		expect(body).toEqual({
			title: "Registro trocado",
			description: "Goteira no registro",
			roomId: sala.id,
			contractorId: null,
		});
		await user.click(screen.getByRole("button", { name: "Pins" }));
		expect(
			await screen.findByRole("button", { name: /Registro trocado/ }),
		).toBeVisible();
	});

	it("cancels the edit with Escape and sends nothing", async () => {
		const pin = pinOf();
		const { fetchMock } = open(pin);
		const user = await openDetail(pin.title);
		await user.click(screen.getByRole("button", { name: "Editar" }));
		const title = await screen.findByRole("textbox", { name: "Título" });
		await user.type(title, " extra");
		await user.keyboard("{Escape}");
		expect(
			await screen.findByRole("heading", { name: `Pin ${pin.number}` }),
		).toBeVisible();
		expect(screen.queryByRole("textbox", { name: "Título" })).toBeNull();
		expect(
			fetchMock.mock.calls.filter(
				([, init]) => (init as RequestInit | undefined)?.method === "PATCH",
			),
		).toEqual([]);
	});

	it("offers Pins when a restored edit cannot load, and a reload after Pins opens nothing", async () => {
		const pin = pinOf();
		keepEdit(pin);
		open(pin, { failPin: true });
		expect(
			await screen.findByText("Não foi possível abrir o pin"),
		).toBeVisible();
		await userEvent.click(screen.getByRole("button", { name: "Pins" }));
		expect(await screen.findByRole("heading", { name: "Pins" })).toBeVisible();

		cleanup();
		open(pin);
		await expectNothingOpen();
	});
});

describe("ADR 0089: a tap on the plan leaves a restored pin edit and forgets it", () => {
	it.each([
		{ tapped: "another pin", number: 2 },
		{ tapped: "the edited pin", number: 1 },
	])(
		"forgets the edit when $tapped is tapped, so a reload opens nothing",
		async ({ number }) => {
			const first = pinOf();
			const second: Pin = {
				...pinOf(),
				number: 2,
				title: "Tomada solta na sala",
				x: 0.7,
				y: 0.65,
			};
			keepEdit(first);
			open(first, { also: [second] });
			expect(
				await screen.findByRole("textbox", { name: "Título" }),
			).toHaveValue(KEPT_TITLE);

			tapMarker(number === 1 ? first : second);
			expect(
				await screen.findByRole("heading", { name: `Pin ${number}` }),
			).toBeVisible();
			expect(screen.queryByRole("textbox", { name: "Título" })).toBeNull();

			cleanup();
			open(first, { also: [second] });
			await expectNothingOpen();
		},
	);
});
