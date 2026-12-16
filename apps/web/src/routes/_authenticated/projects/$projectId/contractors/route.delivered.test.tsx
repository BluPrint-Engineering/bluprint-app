import { PROJECT_DELIVERED, type ProjectSummary } from "@bluprint/shared";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import {
	AURORA,
	contractorsScreenApi,
	dialog,
	nameField,
	openContractors,
	rowNames,
} from "@/test/contractorsScreen";
import { project } from "@/test/projectsApi";
import { problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

afterEach(resetStubsAndToasts);

const LOCKED = "A obra foi entregue: as empresas não podem mais ser alteradas.";
const DELIVERED: ProjectSummary = {
	...project(31, "manager", "delivered"),
	name: AURORA.name,
};

function expectNothingToChange() {
	expect(screen.queryByRole("button", { name: "Nova empresa" })).toBeNull();
	expect(screen.queryByRole("button", { name: /^Ações de / })).toBeNull();
	expect(screen.queryByRole("button", { name: /^Wack Hidráulica/ })).toBeNull();
}

describe("Empresas da obra of a delivered project (RF-216)", () => {
	test("shows both lists with the lock line and nothing to change", async () => {
		const { handler } = contractorsScreenApi({ summary: DELIVERED });
		await openContractors(handler);

		expect(screen.getByText(LOCKED)).toBeVisible();
		expect(rowNames("Ativas")).toHaveLength(3);
		expect(rowNames("Desativadas")).toEqual(["Fiorini Elétrica"]);
		expectNothingToChange();
	});

	test("turns read-only when a save finds the project delivered", async () => {
		let delivered = false;
		const { handler } = contractorsScreenApi({
			summary: () => (delivered ? DELIVERED : AURORA),
			answer: () => {
				delivered = true;
				return problem(409, PROJECT_DELIVERED);
			},
		});
		await openContractors(handler);
		await userEvent.click(screen.getByRole("button", { name: "Nova empresa" }));
		await userEvent.type(nameField(), "Hellers Instalações");

		await userEvent.click(dialog().getByRole("button", { name: "Salvar" }));

		expect(await screen.findByText(LOCKED)).toBeVisible();
		expect(screen.queryByRole("dialog")).toBeNull();
		expectNothingToChange();
	});
});
