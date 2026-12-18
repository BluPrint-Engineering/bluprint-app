import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { contractorOf } from "@/test/contractorsApi";
import {
	AURORA,
	chooseFromMenu,
	confirmation,
	contractorsScreenApi,
	holdReadsAfterAWrite,
	openContractors,
	rowNames,
} from "@/test/contractorsScreen";
import { problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";

afterEach(resetStubsAndToasts);

describe("Desativar asks first, one fact per line (E5)", () => {
	test("names the contractor, that it leaves the new-pin list and that its pending pins stay with it", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);

		await chooseFromMenu("Luz Forte Elétrica", "Desativar");

		expect(
			confirmation().getByRole("heading", {
				name: "Desativar Luz Forte Elétrica?",
			}),
		).toBeVisible();
		expect(
			confirmation()
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual(["Sai da lista de pin novo.", "6 pendentes continuam com ela."]);
		expect(server.writes).toEqual([]);
	});

	test("says only that it leaves the new-pin list when it has no pending pin", async () => {
		const { handler } = contractorsScreenApi({
			contractors: [contractorOf("Hellers Instalações")],
		});
		await openContractors(handler);

		await chooseFromMenu("Hellers Instalações", "Desativar");

		expect(
			confirmation()
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual(["Sai da lista de pin novo."]);
	});

	test("keeps the contractor active and sends nothing on Cancelar", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await chooseFromMenu("Luz Forte Elétrica", "Desativar");

		await userEvent.click(
			confirmation().getByRole("button", { name: "Cancelar" }),
		);

		expect(screen.queryByRole("alertdialog")).toBeNull();
		expect(rowNames("Ativas")).toContain("Luz Forte Elétrica");
		expect(server.writes).toEqual([]);
	});

	test("moves the contractor to Desativadas on Desativar", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);
		await chooseFromMenu("Luz Forte Elétrica", "Desativar");

		await userEvent.click(
			confirmation().getByRole("button", { name: "Desativar" }),
		);

		await waitFor(() =>
			expect(rowNames("Desativadas")).toEqual([
				"Fiorini Elétrica",
				"Luz Forte Elétrica",
			]),
		);
		expect(screen.queryByRole("alertdialog")).toBeNull();
		const luzForte = server
			.contractors()
			.find(({ name }) => name === "Luz Forte Elétrica");
		expect(server.writes.map(({ method, path }) => [method, path])).toEqual([
			[
				"POST",
				`/api/projects/${AURORA.id}/contractors/${luzForte?.id}/deactivate`,
			],
		]);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações de Luz Forte Elétrica" }),
			).toHaveFocus(),
		);
	});

	test("closes and says the contractor was deactivated without waiting for the list to be read again", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(
			combine(holdReadsAfterAWrite(server.writes), handler),
		);
		await chooseFromMenu("Luz Forte Elétrica", "Desativar");

		await userEvent.click(
			confirmation().getByRole("button", { name: "Desativar" }),
		);

		expect(
			await screen.findByText("Luz Forte Elétrica desativada."),
		).toBeVisible();
		expect(screen.queryByRole("alertdialog")).toBeNull();
		expect(rowNames("Desativadas")).toEqual([
			"Fiorini Elétrica",
			"Luz Forte Elétrica",
		]);
	});

	test("keeps the confirmation open with the failure when the deactivation fails", async () => {
		const { handler } = contractorsScreenApi({
			answer: () => problem(500, "INTERNAL_ERROR"),
		});
		await openContractors(handler);
		await chooseFromMenu("Luz Forte Elétrica", "Desativar");

		await userEvent.click(
			confirmation().getByRole("button", { name: "Desativar" }),
		);

		expect(
			await confirmation().findByText(
				"Não foi possível desativar a empresa. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();
		expect(
			confirmation().getByRole("button", { name: "Desativar" }),
		).toBeEnabled();
	});
});

describe("Reativar does not ask", () => {
	test("brings the contractor back to Ativas at once", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(handler);

		await chooseFromMenu("Fiorini Elétrica", "Reativar");

		await waitFor(() =>
			expect(rowNames("Ativas")).toContain("Fiorini Elétrica"),
		);
		expect(screen.queryByRole("alertdialog")).toBeNull();
		expect(screen.queryByRole("region", { name: "Desativadas" })).toBeNull();
		expect(server.writes.map(({ path }) => path.split("/").at(-1))).toEqual([
			"reactivate",
		]);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações de Fiorini Elétrica" }),
			).toHaveFocus(),
		);
	});

	test("says the contractor is back without waiting for the list to be read again", async () => {
		const { handler, server } = contractorsScreenApi();
		await openContractors(
			combine(holdReadsAfterAWrite(server.writes), handler),
		);

		await chooseFromMenu("Fiorini Elétrica", "Reativar");

		expect(
			await screen.findByText(
				"Fiorini Elétrica voltou para a lista de pin novo.",
			),
		).toBeVisible();
		expect(rowNames("Ativas")).toContain("Fiorini Elétrica");
		expect(screen.queryByRole("region", { name: "Desativadas" })).toBeNull();
	});
});

describe("an assistant of the project", () => {
	test("deactivates and reactivates too", async () => {
		const { handler } = contractorsScreenApi({
			summary: { ...AURORA, role: "assistant" },
		});
		await openContractors(handler);

		await chooseFromMenu("Wack Hidráulica", "Desativar");
		await userEvent.click(
			confirmation().getByRole("button", { name: "Desativar" }),
		);
		await waitFor(() =>
			expect(rowNames("Desativadas")).toContain("Wack Hidráulica"),
		);
		await chooseFromMenu("Wack Hidráulica", "Reativar");

		await waitFor(() =>
			expect(rowNames("Ativas")).toContain("Wack Hidráulica"),
		);
	});
});
