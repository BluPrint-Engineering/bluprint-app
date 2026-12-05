import type { OrganizationReservations } from "@bluprint/shared";
import { cleanup, screen } from "@testing-library/react";
import { project } from "@/test/projectsApi";
import { json, organization, renderAt } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";

import { click, type Page, textField, user } from "./entry";

export function newProjectPage(): Page {
	const created = { ...project(9, "admin"), name: "Casa Nova" };
	const server = expiringServer(
		(url, init) => {
			if (url.pathname === "/api/projects" && init?.method === "POST") {
				return json(created, 201);
			}
			if (url.pathname === `/api/projects/${created.id}`) return json(created);
			if (url.pathname === "/api/organization/units") {
				return json({
					contracted: 500,
					reserved: 300,
					free: 200,
					reclaimable: 0,
				});
			}
			return undefined;
		},
		{ organization: { ...organization, role: "admin" } },
	);
	const path = "/projects/new";
	return {
		path,
		ready: () =>
			screen.findByRole("textbox", { name: "Nome da obra", hidden: true }),
		inline: [],
		entries: {
			createProject: {
				open: async () => {},
				...textField("Nome da obra", "Casa Nova", ""),
				fill: async () => {
					await textField("Nome da obra", "Casa Nova", "").fill();
					await textField("Unidades reservadas", "12", "").fill();
				},
				submit: click("button", "Criar obra"),
				cancel: async () => {
					await user.click(await screen.findByRole("link", { name: "Obras" }));
					await screen.findByRole("heading", { name: "Obras", hidden: true });
				},
				reenter: async () => {
					cleanup();
					renderAt(path);
					await screen.findByRole("textbox", { name: "Nome da obra" });
				},
				shows: [],
				request: "POST /api/projects",
			},
		},
		server,
	};
}

export function unitsPage(): Page {
	const aurora = "0190a000-0000-7000-8000-00000000000a";
	let reservations: OrganizationReservations = {
		items: [
			{ projectId: aurora, name: "Edifício Aurora", reserved: 300, used: 180 },
		],
		delivered: { projects: 0, used: 0 },
	};
	const server = expiringServer(
		(url, init) => {
			if (url.pathname === "/api/organization/units/reservations") {
				if (init?.method === "PATCH") {
					const { items } = JSON.parse(String(init.body)) as {
						items: { projectId: string; reserved: number }[];
					};
					reservations = {
						...reservations,
						items: reservations.items.map((row) => ({
							...row,
							reserved:
								items.find((item) => item.projectId === row.projectId)
									?.reserved ?? row.reserved,
						})),
					};
				}
				return json(reservations);
			}
			if (url.pathname === "/api/organization/units") {
				return json({
					contracted: 2000,
					reserved: 300,
					free: 1700,
					reclaimable: 120,
				});
			}
			return undefined;
		},
		{ organization: { ...organization, role: "admin" } },
	);
	return {
		path: "/units",
		ready: () =>
			screen.findByRole("textbox", {
				name: "Reserva de Edifício Aurora",
				hidden: true,
			}),
		inline: [],
		entries: {
			reservations: {
				open: async () => {},
				...textField("Reserva de Edifício Aurora", "320", "300"),
				submit: click("button", "Salvar"),
				cancel: async () => {
					const discard = screen.queryByRole("button", { name: "Descartar" });
					if (discard) await user.click(discard);
				},
				shows: [],
				request: "PATCH /api/organization/units/reservations",
			},
		},
		server,
	};
}
