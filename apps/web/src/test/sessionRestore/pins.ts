import type { ListedPlan, Pin } from "@bluprint/shared";
import { screen } from "@testing-library/react";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { planFile } from "@/test/planImageLink";
import { json, signedIn } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { room } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { baseCatalog } from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";
import { CANCEL, SAVE } from "./entries";
import { byRole, click, type Entry, type Page, textField, user } from "./entry";

const TITLE = "Registro pingando";
const TYPED = "Registro trocado";
const COMMENT = "A Wack vem na quinta.";

export function pinsPage(): Page {
	const unit = nth(ninth.units, 0);
	const catalog = baseCatalog();
	const general = catalog.find(({ name }) => name === "Geral");
	const plumbing = catalog.find(({ name }) => name === "Hidráulica");
	if (!general || !plumbing) throw new Error("catalog");
	const sala = room("Sala");
	const planId = nextId();
	const pinId = nextId();
	const pin: Pin = {
		id: pinId,
		projectId: OBRA.id,
		planId,
		locationId: unit.id,
		number: 1,
		disciplineId: plumbing.id,
		roomId: sala.id,
		contractorId: null,
		title: TITLE,
		description: "Goteira no registro",
		x: 0.4,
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
	const plan: ListedPlan = {
		id: planId,
		locationId: unit.id,
		disciplineId: general.id,
		...planFile(),
		width: 800,
		height: 600,
		name: "Planta baixa",
		uploadedBy: signedIn.user.id,
		uploadedAt: "2026-01-01T00:00:00.000Z",
		supersededAt: null,
		pendingPins: 1,
	};
	const base = `/api/projects/${OBRA.id}`;
	const server = expiringServer(
		combine(
			(url, init) => {
				if (url.pathname === `${base}/disciplines`) {
					return json({ items: catalog });
				}
				if (url.pathname === `${base}/contractors`) return json({ items: [] });
				if (url.pathname === `${base}/locations/${unit.id}/plans`) {
					return json({ items: [plan] });
				}
				if (url.pathname === `${base}/plans/${planId}/pins`) {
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
								photoCount: 1,
							},
						],
					});
				}
				if (
					url.pathname === `${base}/pins/${pinId}` &&
					init?.method === "PATCH"
				) {
					const body = JSON.parse(String(init.body)) as { title: string };
					pin.title = body.title;
					return json(pin);
				}
				if (url.pathname === `${base}/pins/${pinId}/events`) {
					return json({ items: [] });
				}
				if (
					url.pathname === `${base}/pins/${pinId}/comments` &&
					init?.method === "POST"
				) {
					const body = JSON.parse(String(init.body)) as { text: string };
					return json({
						id: nextId(),
						type: "comment",
						authorId: signedIn.user.id,
						authorName: signedIn.user.name,
						occurredAt: "2026-01-02T00:00:00.000Z",
						text: body.text,
					});
				}
				if (url.pathname === `${base}/pins/${pinId}`) return json(pin);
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
	);
	const title = textField("Título", TYPED, TITLE);
	const editPin: Entry = {
		open: async () => {
			await user.click(
				await screen.findByRole("button", { name: new RegExp(TITLE) }),
			);
			await user.click(await screen.findByRole("button", { name: "Editar" }));
		},
		...title,
		submit: SAVE,
		cancel: CANCEL,
		exit: click("button", "Pins"),
		shows: ["Título"],
		focusAfterCancel: byRole("button", "Editar"),
		focusAfterSave: byRole("button", "Editar"),
		request: `PATCH ${base}/pins/${pinId}`,
	};
	const comment = textField("Comentário", COMMENT, "");
	const commentPin: Entry = {
		open: async () => {
			await user.click(
				await screen.findByRole("button", { name: new RegExp(TITLE) }),
			);
		},
		...comment,
		submit: click("button", "Enviar comentário"),
		cancel: click("button", "Pins"),
		exit: async () => {
			const back = screen.queryByRole("button", { name: "Pins" });
			if (back) await user.click(back);
		},
		shows: ["Comentário"],
		request: `POST ${base}/pins/${pinId}/comments`,
	};
	return {
		path: pathOf(unit.id),
		ready: () => screen.findByRole("heading", { name: unit.name }),
		inline: ["Título", "Comentário"],
		entries: { editPin, commentPin },
		server,
	};
}
