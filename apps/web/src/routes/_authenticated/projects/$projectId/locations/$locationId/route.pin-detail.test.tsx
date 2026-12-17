import type { Pin, Plan, Room } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	forgetFailedSubmission,
	rememberFailedSubmission,
} from "@/features/auth";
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

function open(pin: Pin, failPin = false) {
	const base = `/api/projects/${OBRA.id}`;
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
					return json({
						items: [
							{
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
							},
						],
					});
				}
				if (
					url.pathname === `${base}/pins/${pin.id}` &&
					init?.method === "PATCH"
				) {
					const body = JSON.parse(String(init.body)) as Partial<Pin>;
					Object.assign(pin, body, { title: body.title ?? pin.title });
					return json(pin);
				}
				if (url.pathname === `${base}/pins/${pin.id}`) {
					return failPin
						? json({ type: "about:blank", title: "Error", status: 500 }, 500)
						: json(pin);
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

afterEach(() => {
	vi.unstubAllGlobals();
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
		expect(
			screen.queryByRole("button", { name: /Concluir|Reabrir|Excluir/ }),
		).toBeNull();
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

	it("offers Pins when a restored edit cannot load", async () => {
		const pin = pinOf();
		const path = pathOf(unit.id);
		rememberFailedSubmission({
			accountId: signedIn.user.id,
			path,
			kind: "update-pin",
			variables: {
				pinId: pin.id,
				title: pin.title,
				description: pin.description,
				roomId: pin.roomId,
				contractorId: pin.contractorId,
			},
		});
		open(pin, true);
		expect(
			await screen.findByText("Não foi possível abrir o pin"),
		).toBeVisible();
		await userEvent.click(screen.getByRole("button", { name: "Pins" }));
		expect(await screen.findByRole("heading", { name: "Pins" })).toBeVisible();
		forgetFailedSubmission({
			accountId: signedIn.user.id,
			path,
			kind: "update-pin",
		});
	});
});
