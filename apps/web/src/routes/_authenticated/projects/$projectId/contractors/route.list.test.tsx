import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { contractorOf } from "@/test/contractorsApi";
import {
	AURORA,
	contractorsScreenApi,
	openContractors,
	rowNames,
	rowOf,
	section,
} from "@/test/contractorsScreen";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { setViewport } from "@/test/viewport";

afterEach(resetStubsAndToasts);

describe("the Empresas da obra list (E1)", () => {
	test("splits the contractors into Ativas and Desativadas, each with its disciplines and pending pins", async () => {
		await openContractors(contractorsScreenApi().handler);

		expect(screen.getByText(AURORA.name)).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Configuração da obra" }),
		).toHaveAttribute("href", `/projects/${AURORA.id}/configuration`);
		expect(rowNames("Ativas")).toEqual([
			"Luz Forte Elétrica",
			"Prime Instalações",
			"Wack Hidráulica",
		]);
		expect(section("Ativas").getByText("3 empresas")).toBeInTheDocument();
		expect(rowNames("Desativadas")).toEqual(["Fiorini Elétrica"]);
		expect(section("Desativadas").getByText("1 empresa")).toBeInTheDocument();
		expect(rowOf("Wack Hidráulica").getByText("Hidráulica")).toBeVisible();
		expect(rowOf("Wack Hidráulica").getByText("7 pendentes")).toBeVisible();
		expect(rowOf("Prime Instalações").getByText("1 pendente")).toBeVisible();
		expect(rowOf("Fiorini Elétrica").getByText("Elétrica")).toBeVisible();
	});

	test("says when a contractor serves no discipline and has no pending pin", async () => {
		const { handler } = contractorsScreenApi({
			contractors: [contractorOf("Hellers Instalações")],
		});
		await openContractors(handler);

		expect(
			rowOf("Hellers Instalações").getByText("Sem disciplina"),
		).toBeVisible();
		expect(
			rowOf("Hellers Instalações").getByText("nenhum pendente"),
		).toBeVisible();
	});

	test("hides Desativadas while every contractor is active", async () => {
		const { handler } = contractorsScreenApi({
			contractors: [contractorOf("Hellers Instalações")],
		});
		await openContractors(handler);

		expect(screen.queryByRole("region", { name: "Desativadas" })).toBeNull();
	});

	test("shows an empty Ativas with Nova empresa when the project has no contractor", async () => {
		const { handler } = contractorsScreenApi({ contractors: [] });
		await openContractors(handler);

		expect(section("Ativas").getByText("Nenhuma empresa ativa.")).toBeVisible();
		expect(
			screen.getByRole("button", { name: "Nova empresa" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	test("puts Nova empresa at the end of Ativas on a phone and beside the title on a computer", async () => {
		const { handler } = contractorsScreenApi();
		await openContractors(handler);
		expect(
			section("Ativas").queryByRole("button", { name: "Nova empresa" }),
		).toBeNull();
		expect(screen.getByRole("button", { name: "Nova empresa" })).toBeVisible();

		setViewport("phone");

		expect(
			await section("Ativas").findByRole("button", { name: "Nova empresa" }),
		).toBeVisible();
		expect(
			screen.getAllByRole("button", { name: "Nova empresa" }),
		).toHaveLength(1);
	});

	test("explains on the help of Desativadas that they leave the new-pin list and keep their pins", async () => {
		await openContractors(contractorsScreenApi().handler);

		await userEvent.click(
			section("Desativadas").getByRole("button", {
				name: "Ajuda: Desativadas",
			}),
		);

		expect(
			section("Desativadas").getByText("Não aparecem na lista de pin novo."),
		).toBeVisible();
		expect(
			section("Desativadas").getByText("Os pins delas continuam com elas."),
		).toBeVisible();
	});
});
