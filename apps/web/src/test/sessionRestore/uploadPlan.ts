import type { SavedPlans } from "@bluprint/shared";
import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { planFile } from "@/test/planImageLink";
import { json, renderAt } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { structureApi } from "@/test/structureApi/structure";
import { click, type Page, user } from "./entry";

const PROJECT_ID = "0199a1f4-3c2e-7d5a-9b1e-2f4c6a8e0d21";
const GERAL = "0190b100-0000-7000-8000-000000000001";
const PLUMBING = "0190b100-0000-7000-8000-000000000002";
const FILE_NAME = "planta.jpg";
const TYPED = "Planta hidráulica";

const catalog = [
	catalogDiscipline("Geral", { type: "general", id: GERAL }),
	catalogDiscipline("Hidráulica", { type: "base", id: PLUMBING }),
	catalogDiscipline("Elétrica", { type: "base" }),
];

function savedPlan(body: {
	name: string;
	disciplineId: string;
	locationIds: string[];
	fileId: string;
}): SavedPlans {
	return {
		items: body.locationIds.map((locationId) => ({
			id: "0190b100-0000-7000-8000-000000000099",
			locationId,
			disciplineId: body.disciplineId,
			...planFile(body.fileId),
			width: 8,
			height: 8,
			name: body.name,
			uploadedBy: null,
			uploadedAt: "2026-12-14T17:30:00.000Z",
			supersededAt: null,
			pendingPins: 0,
		})),
	};
}

export function uploadPlanPage(phone = false): Page {
	URL.createObjectURL = () => "blob:plan";
	URL.revokeObjectURL = () => undefined;
	HTMLImageElement.prototype.decode = function decode() {
		Object.defineProperty(this, "naturalWidth", {
			configurable: true,
			value: 8,
		});
		Object.defineProperty(this, "naturalHeight", {
			configurable: true,
			value: 8,
		});
		return Promise.resolve();
	};
	const level = floor("1º andar", ["101"]);
	const unitId = level.units[0]?.id ?? "";
	const structure = structureOf([tower("Torre A", [level])]);
	const path = `/projects/${PROJECT_ID}/plans/new?location=${unitId}`;
	const server = expiringServer(
		combine(
			(url, init) => {
				const base = `/api/projects/${PROJECT_ID}`;
				if (url.pathname === `${base}/disciplines`)
					return json({ items: catalog });
				if (url.pathname === `${base}/locations/${unitId}/plans`) {
					return json({ items: [] });
				}
				if (url.pathname === `${base}/files` && init?.method === "POST") {
					const { id } = JSON.parse(String(init.body)) as { id: string };
					return json({ id, uploadUrl: "http://localhost/plan-file" });
				}
				if (url.pathname.endsWith("/confirm") && init?.method === "POST") {
					const fileId = url.pathname.split("/").at(-2) ?? "";
					return json({
						id: fileId,
						purpose: "plan",
						contentType: "image/jpeg",
						size: 4,
						width: 8,
						height: 8,
					});
				}
				if (url.pathname === `${base}/plans` && init?.method === "POST") {
					return json(
						savedPlan(
							JSON.parse(String(init.body)) as Parameters<typeof savedPlan>[0],
						),
					);
				}
				return undefined;
			},
			structureApi(PROJECT_ID, structure),
		),
	);
	const name = () => screen.findByRole("textbox", { name: "Nome da planta" });
	return {
		path,
		...(phone && { phone: true as const }),
		ready: async () => {
			await screen.findByRole("heading", { name: "Subir planta" });
			await act(async () => {
				await Promise.resolve();
			});
		},
		inline: ["Nome da planta"],
		entries: {
			createPlan: {
				open: async () => {
					await user.upload(
						screen.getByLabelText("Arquivo da planta", { selector: "input" }),
						new File(["jpeg"], FILE_NAME, { type: "image/jpeg" }),
					);
					if (phone) {
						await user.click(
							await screen.findByRole("button", { name: "Continuar" }),
						);
					}
					await waitFor(async () => expect(await name()).toHaveValue("planta"));
				},
				fill: async () => {
					await user.clear(await name());
					await user.type(await name(), TYPED);
					await user.click(
						await screen.findByRole("radio", { name: "Hidráulica" }),
					);
				},
				expectTyped: async () => {
					expect(await name()).toHaveValue(TYPED);
					expect(
						await screen.findByRole("radio", { name: "Hidráulica" }),
					).toBeChecked();
				},
				expectCurrent: async () => {
					expect(await name()).toHaveValue("planta");
					expect(
						await screen.findByRole("radio", { name: "Geral" }),
					).toBeChecked();
				},
				submit: click("button", "Salvar na 101"),
				...(!phone && {
					focusAfterCancel: () =>
						screen.findByRole("button", { name: "Escolher arquivo" }),
				}),
				cancel: async () => {
					if (phone) {
						await user.click(await screen.findByRole("link", { name: "101" }));
						await waitFor(() =>
							expect(
								screen.queryByRole("heading", { name: "Subir planta" }),
							).toBeNull(),
						);
						return;
					}
					await user.click(
						await screen.findByRole("button", { name: "Cancelar" }),
					);
					await screen.findByRole("button", { name: "Escolher arquivo" });
				},
				reenter: async () => {
					cleanup();
					renderAt(path);
					await screen.findByRole("heading", { name: "Subir planta" });
					await act(async () => {
						await Promise.resolve();
					});
				},
				afterSave: async () => {
					await user.click(
						await screen.findByRole("button", { name: "Cancelar" }),
					);
					await screen.findByRole("button", { name: "Escolher arquivo" });
				},
				shows: ["Nome da planta"],
				request: `POST /api/projects/${PROJECT_ID}/files`,
				writesOnSave: [
					`POST /api/projects/${PROJECT_ID}/files`,
					"PUT /plan-file",
					expect.stringMatching(
						new RegExp(
							`^POST /api/projects/${PROJECT_ID}/files/[\\w-]+/confirm$`,
						),
					),
					`POST /api/projects/${PROJECT_ID}/plans`,
				],
			},
		},
		server,
	};
}
