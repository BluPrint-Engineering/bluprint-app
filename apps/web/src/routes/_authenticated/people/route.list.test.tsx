import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	crew,
	GUILHERME,
	openPeople,
	rowOf,
	user,
	viewerOnly,
} from "@/test/peopleApi";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const SEARCH = "Buscar por nome ou e-mail";

const section = () => screen.getByRole("region", { name: "Na construtora" });

const shownNames = () =>
	crew()
		.map(({ name }) => name)
		.filter((name) => within(section()).queryByText(name));

async function search(text: string) {
	const field = screen.getByRole("textbox", { name: SEARCH });
	await user.clear(field);
	await user.type(field, text);
}

describe("people list", () => {
	afterEach(resetStubsAndToasts);

	test("lists everyone with their default role and projects by name on the desktop (P1)", async () => {
		openPeople("/people");

		await screen.findByRole("region", { name: "Na construtora" });
		expect(screen.getByRole("heading", { name: "Pessoas" })).toBeVisible();
		expect(screen.getByText("Construtora Horizonte")).toBeInTheDocument();
		expect(within(section()).getByText("5 pessoas")).toBeInTheDocument();
		expect(
			within(rowOf("Guilherme Araújo")).getByText(
				"Gerente · Edifício Aurora, Residencial Jardins, Torre Atlântica",
			),
		).toBeInTheDocument();
		expect(within(rowOf("Guilherme Araújo")).getByText("GA")).toBeVisible();
		expect(
			within(rowOf("Júlia Pereira")).getByText("Assistente · sem obra"),
		).toBeInTheDocument();
		expect(
			within(rowOf("Rafael Souza")).getByText("Todas as obras"),
		).toBeInTheDocument();
		expect(within(rowOf("Rafael Souza")).getByText("Admin")).toBeVisible();
		expect(within(rowOf("Guilherme Araújo")).getByRole("link")).toHaveAttribute(
			"href",
			`/people/${GUILHERME}`,
		);
	});

	test("counts projects instead of naming them on the phone (P1)", async () => {
		openPeople("/people", { viewport: "phone" });

		await screen.findByRole("region", { name: "Na construtora" });
		expect(
			within(rowOf("Guilherme Araújo")).getByText("Gerente · 3 obras"),
		).toBeInTheDocument();
		expect(
			within(rowOf("Carla Mendes")).getByText("Assistente · 1 obra"),
		).toBeInTheDocument();
		expect(
			within(rowOf("Júlia Pereira")).getByText("Assistente · sem obra"),
		).toBeInTheDocument();
	});

	test("marks the viewer's own row with Você and opens no page from it (P1)", async () => {
		openPeople("/people");

		await screen.findByRole("region", { name: "Na construtora" });
		const own = rowOf("Ana Ribeiro");
		expect(within(own).getByText("Você")).toBeVisible();
		expect(within(own).getByText("Todas as obras")).toBeInTheDocument();
		expect(within(own).queryByRole("link")).not.toBeInTheDocument();
	});

	test("opens a person's page from their row", async () => {
		const { router } = openPeople("/people");

		await user.click(
			within(await waitFor(() => rowOf("Guilherme Araújo"))).getByRole("link"),
		);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe(`/people/${GUILHERME}`);
		});
		expect(
			await screen.findByRole("heading", { name: "Guilherme Araújo" }),
		).toBeVisible();
	});

	test("searches names and e-mails on the device, ignoring accents and case (P2)", async () => {
		const { calls } = openPeople("/people", { viewport: "phone" });
		await screen.findByRole("region", { name: "Na construtora" });

		await search("gui");
		expect(shownNames()).toEqual(["Guilherme Araújo"]);
		expect(within(section()).getByText("1 pessoa")).toBeInTheDocument();

		await search("ARAUJO");
		expect(shownNames()).toEqual(["Guilherme Araújo"]);

		await search("julia@");
		expect(shownNames()).toEqual(["Júlia Pereira"]);

		await search("Fernanda");
		expect(within(section()).getByText("Ninguém com esse nome.")).toBeVisible();
		expect(within(section()).queryByRole("list")).not.toBeInTheDocument();

		expect(
			calls.filter(({ path }) => path === "/api/organization/people"),
		).toHaveLength(1);
	});

	test("clears the search and shows everyone again", async () => {
		openPeople("/people");
		await screen.findByRole("region", { name: "Na construtora" });
		await search("gui");

		await user.click(screen.getByRole("button", { name: "Limpar busca" }));

		expect(screen.getByRole("textbox", { name: SEARCH })).toHaveValue("");
		expect(screen.getByRole("textbox", { name: SEARCH })).toHaveFocus();
		expect(within(section()).getAllByRole("listitem")).toHaveLength(5);
	});

	test("opens Adicionar pessoas for an admin alone without pending invitations (P6, #522)", async () => {
		openPeople("/people", { people: viewerOnly() });

		expect(await screen.findByText("Só você por aqui")).toBeVisible();
		expect(screen.getByText("Adicione quem trabalha nas obras.")).toBeVisible();
		expect(
			screen.queryByRole("region", { name: "Na construtora" }),
		).not.toBeInTheDocument();
		const empty = screen.getByRole("status");
		const opener = within(empty).getByRole("button", {
			name: "Adicionar pessoas",
		});
		await user.click(opener);
		expect(
			await screen.findByRole("dialog", { name: "Adicionar pessoas" }),
		).toBeVisible();
	});
});
