import type { OrganizationUnits, ProjectSummary } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { project } from "@/test/projectsApi";
import { json, type stubApi } from "@/test/renderApp";

export const OBRA: ProjectSummary = {
	...project(7),
	name: "Casa Moinhos",
	units: { reserved: 400, used: 250 },
};
export const CONFIG_PATH = `/projects/${OBRA.id}/configuration`;
export const UNITS: OrganizationUnits = {
	contracted: 700,
	reserved: 550,
	free: 150,
	reclaimable: 150,
};
export const SAVE_FAILED =
	"Não foi possível salvar a reserva. Confira sua conexão e tente de novo.";
export const UNITS_FAILED =
	"Não foi possível carregar as unidades livres. Confira sua conexão e tente de novo.";

export type Patch = (reserved: number) => Promise<Response> | Response;

export function reservationApi(
	initial: ProjectSummary,
	{ patch, units = UNITS }: { patch?: Patch; units?: OrganizationUnits } = {},
) {
	const state = { current: initial, units };
	const handler = (url: URL, init?: RequestInit) => {
		if (url.pathname === "/api/organization/units") return json(state.units);
		if (url.pathname === "/api/projects") {
			return json({
				items: [state.current],
				total: 1,
				counts: { active: 1, delivered: 0 },
			});
		}
		if (url.pathname === `/api/projects/${initial.id}/units`) {
			const { reserved } = JSON.parse(String(init?.body)) as {
				reserved: number;
			};
			if (patch) return patch(reserved);
			state.units = {
				...state.units,
				free: state.units.free + state.current.units.reserved - reserved,
			};
			state.current = {
				...state.current,
				units: { ...state.current.units, reserved },
			};
			return json(state.current);
		}
		if (url.pathname === `/api/projects/${initial.id}`)
			return json(state.current);
		return undefined;
	};
	return { state, handler };
}

export function reservationRequests(
	fetchMock: ReturnType<typeof stubApi>["fetchMock"],
) {
	return fetchMock.mock.calls.filter(
		([input]) => String(input) === `/api/projects/${OBRA.id}/units`,
	);
}

export async function openDialog() {
	await userEvent.click(
		await screen.findByRole("button", { name: "Alterar reserva" }),
	);
	return screen.findByRole("dialog", { name: "Alterar reserva" });
}

export async function typeUnits(dialog: HTMLElement, value: string) {
	const field = within(dialog).getByRole("textbox", {
		name: "Unidades reservadas",
	});
	await userEvent.clear(field);
	if (value) await userEvent.type(field, value);
	return field;
}

export function figure(dialog: HTMLElement, label: string) {
	const card = within(dialog).getByText(label).closest("[data-slot=card]");
	if (!card) throw new Error(`No figure named ${label}`);
	return card;
}
