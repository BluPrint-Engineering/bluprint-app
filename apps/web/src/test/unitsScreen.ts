import type {
	OrganizationReservations,
	OrganizationUnits,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
	type ApiHandler,
	json,
	organization,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";

export const UNITS: OrganizationUnits = {
	contracted: 2000,
	reserved: 1700,
	free: 300,
	reclaimable: 288,
};

export const AURORA = "0190a000-0000-7000-8000-00000000000a";

export const JARDINS = "0190a000-0000-7000-8000-00000000000b";

const PRIMAVERA = "0190a000-0000-7000-8000-00000000000c";

export const ATLANTICA = "0190a000-0000-7000-8000-00000000000d";

export const RESERVATIONS: OrganizationReservations = {
	items: [
		{ projectId: AURORA, name: "Edifício Aurora", reserved: 300, used: 180 },
		{
			projectId: JARDINS,
			name: "Residencial Jardins",
			reserved: 400,
			used: 250,
		},
		{
			projectId: PRIMAVERA,
			name: "Residencial Primavera",
			reserved: 50,
			used: 0,
		},
		{ projectId: ATLANTICA, name: "Torre Atlântica", reserved: 500, used: 482 },
	],
	delivered: { projects: 2, used: 450 },
};

export const SAVE_FAILED =
	"Não foi possível salvar as reservas. Confira sua conexão e tente de novo.";

interface Sent {
	items: { projectId: string; reserved: number }[];
}

export function unitsApi(
	options: {
		reservations?: () => Promise<Response> | Response;
		units?: () => Promise<Response> | Response;
		save?: (sent: Sent) => Promise<Response> | Response;
	} = {},
) {
	const sent: Sent[] = [];
	const handler: ApiHandler = (url, init) => {
		if (url.pathname === "/api/organization/units/reservations") {
			if (init?.method === "PATCH") {
				const body = JSON.parse(String(init.body)) as Sent;
				sent.push(body);
				return options.save?.(body) ?? json(savedFrom(RESERVATIONS, body));
			}
			return options.reservations ? options.reservations() : json(RESERVATIONS);
		}
		if (url.pathname === "/api/organization/units") {
			return options.units ? options.units() : json(UNITS);
		}
		return undefined;
	};
	return { sent, handler };
}

function savedFrom(
	base: OrganizationReservations,
	{ items }: Sent,
): OrganizationReservations {
	return {
		...base,
		items: base.items.map((row) => ({
			...row,
			reserved:
				items.find(({ projectId }) => projectId === row.projectId)?.reserved ??
				row.reserved,
		})),
	};
}

export function openAs(role: "admin" | "manager", api: ApiHandler) {
	const stub = stubApi(signedIn, {
		organization: { ...organization, role },
		api,
	});
	return { ...renderAt("/units"), ...stub };
}

export function openUnits(options: Parameters<typeof unitsApi>[0] = {}) {
	const api = unitsApi(options);
	return { ...openAs("admin", api.handler), ...api };
}

export const field = (name: string) =>
	screen.getByRole("textbox", { name: `Reserva de ${name}` });

export async function ready() {
	await screen.findByRole("textbox", { name: "Reserva de Edifício Aurora" });
}

export async function type(name: string, value: string) {
	const input = field(name);
	await userEvent.clear(input);
	if (value) await userEvent.type(input, value);
}

export function figure(label: string) {
	const group = screen.getByRole("region", { name: "Unidades da construtora" });
	return within(group)
		.getByText(label)
		.closest("[data-slot=card]") as HTMLElement;
}

export async function editBoth() {
	await ready();
	await type("Residencial Jardins", "300");
	await type("Torre Atlântica", "650");
}
