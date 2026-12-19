import type { ListedPlan } from "@bluprint/shared";
import { screen } from "@testing-library/react";
import { OBRA, pathOf } from "@/test/locationPage";
import { geral, planPinsApi, unit } from "@/test/planPins";
import { json } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { CANCEL, SAVE } from "./entries";
import { byRole, type Entry, type Page, pick, textField } from "./entry";

const MENU = `Ações da planta ${geral.name}`;

export function planMenuPage(): Page {
	const base = `/api/projects/${OBRA.id}`;
	const plans: ListedPlan[] = [{ ...geral }];
	const server = expiringServer(
		planPinsApi({
			plans,
			pins: [],
			writes: (url, init) => {
				if (init?.method !== "PATCH") return undefined;
				const planId = url.pathname.split("/").pop();
				const { name } = JSON.parse(String(init.body)) as { name: string };
				const renamed = plans.find(({ id }) => id === planId);
				if (!renamed) return undefined;
				renamed.name = name;
				return json(renamed);
			},
		}),
	);
	const rename: Entry = {
		open: () => pick(MENU, "Renomear"),
		...textField("Nome", "Planta revisada", geral.name),
		submit: SAVE,
		cancel: CANCEL,
		shows: ["Renomear a planta"],
		focusAfterCancel: byRole("button", MENU),
		focusAfterSave: byRole("button", "Ações da planta Planta revisada"),
		request: `PATCH ${base}/plans/${geral.id}`,
	};
	return {
		path: `${pathOf(unit.id)}?plan=${geral.id}`,
		ready: () =>
			screen.findByRole("button", { name: /^Ações da planta /, hidden: true }),
		inline: [],
		entries: { rename },
		server,
	};
}
