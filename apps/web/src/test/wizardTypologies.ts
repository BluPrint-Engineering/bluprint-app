import type { CreateStructure } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { vi } from "vitest";
import { project } from "@/test/projectsApi";
import { type ApiHandler, json } from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { structureApi } from "@/test/structureApi/structure";
import { typologiesApi } from "@/test/structureApi/typologies";
import { typologiesStep } from "@/test/structureWizard";

export const user = userEvent.setup({ delay: null });

export const OBRA = { ...project(7), name: "Casa Moinhos" };

export const PATH = `/projects/${OBRA.id}/structure/new`;

export function wizardApi(
	create?: (body: CreateStructure) => Promise<Response>,
): {
	handler: ApiHandler;
	sent: CreateStructure[];
} {
	const sent: CreateStructure[] = [];
	const handler: ApiHandler = combine(
		(url, init) => {
			if (url.pathname === `/api/projects/${OBRA.id}`) return json(OBRA);
			if (url.pathname === `/api/projects/${OBRA.id}/units`) {
				return json({ reserved: 150, used: 0, remaining: 150 });
			}
			if (
				url.pathname === `/api/projects/${OBRA.id}/structure` &&
				init?.method === "POST"
			) {
				const body = JSON.parse(String(init.body)) as CreateStructure;
				sent.push(body);
				return create
					? create(body)
					: json(
							{ counts: { towers: 1, floors: 1, units: 1, commonAreas: 1 } },
							201,
						);
			}
			return undefined;
		},
		structureApi(OBRA.id, emptyStructure),
		typologiesApi(OBRA.id, { typologies: [] }),
	);
	return { handler, sent };
}

export async function createCommonType(name: string) {
	await user.click(
		typologiesStep().getByRole("button", {
			name: "Nova tipologia de área comum",
		}),
	);
	const dialog = within(
		await screen.findByRole("dialog", { name: "Nova tipologia de área comum" }),
	);
	await user.type(dialog.getByRole("textbox", { name: "Nome" }), name);
	await user.click(dialog.getByRole("button", { name: "Criar" }));
	await screen.findByDisplayValue(name);
}

export function resetWizardTypologies() {
	vi.unstubAllGlobals();
	toast.dismiss();
	localStorage.clear();
}
