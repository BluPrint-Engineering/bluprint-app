import {
	type ListedPlan,
	PIN_NOT_FOUND,
	type Pin,
	type PinEvent,
	PROJECT_DELIVERED,
	type ProjectSummary,
	type Room,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { planFile } from "@/test/planImageLink";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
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

function line(
	type: PinEvent["type"],
	occurredAt: string,
	text: string | null,
	authorName: string | null,
): PinEvent {
	return {
		id: nextId(),
		type,
		authorId: authorName ? signedIn.user.id : null,
		authorName,
		authorImage: null,
		occurredAt,
		text,
	};
}

function open(
	pin: Pin,
	events: PinEvent[],
	summary: ProjectSummary = OBRA,
	refuse?: "delivered" | "gone",
) {
	const base = `/api/projects/${summary.id}`;
	const posted: string[] = [];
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
				if (url.pathname === `${base}/pins/${pin.id}/events`) {
					return json({ items: events });
				}
				if (
					url.pathname === `${base}/pins/${pin.id}/comments` &&
					init?.method === "POST"
				) {
					const body = JSON.parse(String(init.body)) as { text: string };
					posted.push(body.text);
					if (refuse === "delivered") return problem(409, PROJECT_DELIVERED);
					if (refuse === "gone") return problem(404, PIN_NOT_FOUND);
					const created = line(
						"comment",
						"2026-01-03T12:00:00.000Z",
						body.text,
						signedIn.user.name,
					);
					events.push(created);
					return json(created);
				}
				if (url.pathname === `${base}/pins/${pin.id}`) return json(pin);
				return undefined;
			},
			api(several, summary, {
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
	return { ...stub, posted };
}

async function openDetail(title: string) {
	const user = userEvent.setup({ delay: null });
	await user.click(
		await screen.findByRole("button", { name: new RegExp(title) }),
	);
	return user;
}

function detailOf(number: number) {
	return screen.getByRole("region", { name: `Pin ${number}` });
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("#495: comments on the pin detail", () => {
	it("lists automatic lines and comments in time order, then sends a comment", async () => {
		const pin = pinOf();
		const events = [
			line("completed", "2026-01-01T10:00:00.000Z", null, "Carla Mendes"),
			line(
				"comment",
				"2026-01-02T10:00:00.000Z",
				"A Wack vem na quinta.",
				"Paula Rocha",
			),
		];
		const { posted } = open(pin, events);
		const user = await openDetail(pin.title);
		const detail = detailOf(pin.number);
		const list = await within(detail).findByRole("list", {
			name: "Histórico",
		});
		const rows = within(list).getAllByRole("listitem");
		expect(rows.map((row) => row.textContent)).toEqual([
			"Concluiu · Carla Mendes",
			"PRPaula RochaA Wack vem na quinta.",
		]);
		const field = within(detail).getByRole("textbox", { name: "Comentário" });
		const edit = within(detail).getByRole("button", { name: "Editar" });
		expect(
			edit.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		await user.type(field, "Trocar o reparo.");
		await user.click(
			within(detail).getByRole("button", { name: "Enviar comentário" }),
		);
		expect(await within(list).findByText("Trocar o reparo.")).toBeVisible();
		expect(within(list).getAllByRole("listitem").at(-1)?.textContent).toContain(
			"Ana Ribeiro",
		);
		expect(field).toHaveValue("");
		expect(posted).toEqual(["Trocar o reparo."]);
	});

	it("does not send a comment made only of spaces", async () => {
		const pin = pinOf();
		const { fetchMock } = open(pin, []);
		const user = await openDetail(pin.title);
		const detail = detailOf(pin.number);
		await user.type(
			within(detail).getByRole("textbox", { name: "Comentário" }),
			"   ",
		);
		await user.click(
			within(detail).getByRole("button", { name: "Enviar comentário" }),
		);
		expect(
			within(detail).getByRole("heading", { name: "Comentários" }),
		).toBeVisible();
		expect(
			within(detail).queryByRole("list", { name: "Histórico" }),
		).toBeNull();
		const sent = fetchMock.mock.calls.filter(
			([, init]) => (init as RequestInit | undefined)?.method === "POST",
		);
		expect(sent).toEqual([]);
	});

	it("keeps the history and hides the field after delivery", async () => {
		const pin = pinOf();
		const delivered: ProjectSummary = {
			...OBRA,
			status: "delivered",
			delivery: { at: "2026-10-14T15:00:00.000Z", by: "Ana Ribeiro" },
		};
		open(
			pin,
			[line("completed", "2026-01-01T10:00:00.000Z", null, null)],
			delivered,
		);
		await openDetail(pin.title);
		const detail = detailOf(pin.number);
		expect(
			await within(detail).findByRole("list", { name: "Histórico" }),
		).toHaveTextContent("Concluiu · Ex-integrante");
		expect(
			within(detail).queryByRole("textbox", { name: "Comentário" }),
		).toBeNull();
		expect(
			within(detail).queryByRole("button", { name: "Enviar comentário" }),
		).toBeNull();
	});

	it("shows the delivered warning and keeps the comment off the list", async () => {
		const pin = pinOf();
		const { posted } = open(pin, [], OBRA, "delivered");
		const user = await openDetail(pin.title);
		const detail = detailOf(pin.number);
		await user.type(
			within(detail).getByRole("textbox", { name: "Comentário" }),
			"Chegou tarde.",
		);
		await user.click(
			within(detail).getByRole("button", { name: "Enviar comentário" }),
		);
		expect(
			await screen.findByText(
				"A obra foi entregue: os pins não podem mais ser alterados.",
			),
		).toBeVisible();
		expect(within(detail).queryByText("Chegou tarde.")).toBeNull();
		expect(posted).toEqual(["Chegou tarde."]);
	});

	it("closes the detail when the pin is gone", async () => {
		const pin = pinOf();
		open(pin, [], OBRA, "gone");
		const user = await openDetail(pin.title);
		const detail = detailOf(pin.number);
		await user.type(
			within(detail).getByRole("textbox", { name: "Comentário" }),
			"Sumiu.",
		);
		await user.click(
			within(detail).getByRole("button", { name: "Enviar comentário" }),
		);
		expect(
			await screen.findByText("Este pin não está mais na planta."),
		).toBeVisible();
		expect(screen.queryByRole("region", { name: "Pin 1" })).toBeNull();
	});
});
