import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	ANA,
	failure,
	GUILHERME,
	JULIA,
	openPeople,
	personPath,
	RAFAEL,
	rowOf,
} from "@/test/peopleApi";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const projects = () => screen.getByRole("region", { name: "Obras" });

describe("person page", () => {
	afterEach(resetStubsAndToasts);

	test("shows the default role, each project with the role on it and the access actions (D1)", async () => {
		openPeople(personPath(GUILHERME));

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Guilherme Araújo",
			}),
		).toBeVisible();
		expect(screen.getByText("guilherme@horizonte.test")).toBeInTheDocument();
		const defaultRole = screen.getByRole("radiogroup", {
			name: "Papel padrão",
		});
		expect(
			within(defaultRole).getByRole("radio", { name: "Gerente" }),
		).toBeChecked();
		expect(
			within(defaultRole).getByRole("radio", { name: "Assistente" }),
		).not.toBeChecked();
		expect(within(projects()).getByText("3 obras")).toBeInTheDocument();
		expect(
			within(rowOf("Edifício Aurora")).getByText("Gerente"),
		).toBeInTheDocument();
		expect(
			within(rowOf("Residencial Jardins")).getByText("Assistente"),
		).toBeInTheDocument();
		expect(
			within(rowOf("Torre Atlântica")).getByText("Gerente · Entregue"),
		).toBeInTheDocument();
		const access = screen.getByRole("region", { name: "Acesso" });
		expect(
			within(access).getByRole("button", { name: "Tornar admin" }),
		).toBeVisible();
		expect(
			within(access).getByRole("button", { name: "Remover da construtora" }),
		).toBeVisible();
	});

	test("offers the project menu only on projects not yet delivered (D1)", async () => {
		openPeople(personPath(GUILHERME), { viewport: "phone" });

		await screen.findByRole("region", { name: "Obras" });
		expect(
			screen.getByRole("button", {
				name: "Ações de Guilherme Araújo em Edifício Aurora",
			}),
		).toBeVisible();
		expect(
			screen.getByRole("button", {
				name: "Ações de Guilherme Araújo em Residencial Jardins",
			}),
		).toBeVisible();
		expect(
			within(rowOf("Torre Atlântica")).queryByRole("button"),
		).not.toBeInTheDocument();
	});

	test("says a person on no project is on none", async () => {
		openPeople(personPath(JULIA));

		await screen.findByRole("region", { name: "Obras" });
		expect(within(projects()).getByText("Sem obra.")).toBeVisible();
		expect(within(projects()).queryByRole("listitem")).not.toBeInTheDocument();
	});

	test("shows another admin with every project and only the removal (D1)", async () => {
		openPeople(personPath(RAFAEL));

		await screen.findByRole("heading", { level: 1, name: "Rafael Souza" });
		expect(within(projects()).getByText("Todas as obras")).toBeInTheDocument();
		expect(within(projects()).getByText("Admin")).toBeInTheDocument();
		expect(
			screen.queryByRole("radiogroup", { name: "Papel padrão" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Tornar admin" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Remover da construtora" }),
		).toBeVisible();
	});

	test("sends a person no longer in the organization back to the list with a warning", async () => {
		const { router } = openPeople(personPath("Zr4nW8kTq1YcB5jH"));

		expect(
			await screen.findByText("Esta pessoa não está mais na construtora."),
		).toBeVisible();
		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/people");
		});
		expect(
			await screen.findByRole("region", { name: "Na construtora" }),
		).toBeVisible();
	});

	test("tells the person could not be read without a name placeholder", async () => {
		openPeople(personPath(GUILHERME), {
			answer: ({ method }) => (method === "GET" ? failure() : undefined),
		});

		expect(
			await screen.findByText("Não foi possível carregar esta pessoa"),
		).toBeVisible();
		expect(document.querySelectorAll("[data-slot=skeleton]")).toHaveLength(0);
	});

	test("sends the viewer's own address to the list", async () => {
		const { router, calls } = openPeople(personPath(ANA));

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/people");
		});
		await screen.findByRole("region", { name: "Na construtora" });
		expect(
			calls.some(({ path }) => path === `/api/organization/people/${ANA}`),
		).toBe(false);
	});
});
