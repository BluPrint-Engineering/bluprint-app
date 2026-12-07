import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { project } from "@/test/projectsApi";
import { json } from "@/test/renderApp";
import { floor, structureOf, tower } from "@/test/structureApi/builders";

export const user = userEvent.setup({ delay: null });

export function build() {
	const ninth = floor(
		"9º andar",
		["901", "902", "903", { name: "904", typology: "Tipologia A" }],
		["Hall"],
	);
	const tenth = floor("10º andar");
	const towerA = tower("Torre A", [ninth, tenth], ["Salão de festas"]);
	const towerB = tower("Torre B", [floor("1º andar", ["101", "102"])]);
	const towerC = tower("Torre C");
	return {
		ninth,
		tenth,
		towerA,
		towerB,
		towerC,
		several: structureOf([towerA, towerB, towerC], ["Guarita"]),
	};
}

export function obra(status: "active" | "delivered" = "active") {
	return { ...project(3, "manager", status), name: "Casa Moinhos" };
}

export const pathOf = (id: string) => `/projects/${obra().id}/locations/${id}`;

export const failure = () => json({}, 500);

export async function pick(menuName: string, itemName: string) {
	await user.click(await screen.findByRole("button", { name: menuName }));
	await user.click(await screen.findByRole("menuitem", { name: itemName }));
}
