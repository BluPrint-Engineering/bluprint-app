import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	failure,
	nameField,
	neverAnswers,
	openProfile,
	SAVE_FAILED,
	saveButton,
	typeName,
	user,
} from "@/test/profileApi";
import { json, organization, problem, signedIn } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

describe("Meu perfil", () => {
	afterEach(resetStubsAndToasts);

	test("M2: the account menu lists Meu perfil before Tema and Sair and opens /profile", async () => {
		const { router } = openProfile("/projects");

		await user.click(
			await screen.findByRole("button", {
				name: `Conta de ${signedIn.user.name}`,
			}),
		);
		const menu = within(await screen.findByRole("menu"));
		const items = menu.getAllByRole("menuitem").map((item) => item.textContent);
		expect(items).toEqual(["Meu perfil", "Sair"]);
		expect(
			menu
				.getByText("Tema")
				.compareDocumentPosition(
					menu.getByRole("menuitem", { name: "Meu perfil" }),
				) & Node.DOCUMENT_POSITION_PRECEDING,
		).toBeTruthy();

		await user.click(menu.getByRole("menuitem", { name: "Meu perfil" }));

		await screen.findByRole("heading", { name: "Meu perfil" });
		expect(router.state.location.pathname).toBe("/profile");
	});

	test("P1: shows the way back, the title, the company, the name and the locked e-mail", async () => {
		openProfile();

		await screen.findByRole("heading", { name: "Meu perfil" });
		expect(screen.getByRole("link", { name: "Obras" })).toHaveAttribute(
			"href",
			"/projects",
		);
		expect(await screen.findByText(organization.name)).toBeInTheDocument();
		expect(await nameField()).toHaveValue(signedIn.user.name);
		expect(
			screen.getByText("Aparece para a equipe e nos relatórios."),
		).toBeInTheDocument();
		const email = screen.getByRole("textbox", { name: "E-mail" });
		expect(email).toHaveValue(signedIn.user.email);
		expect(email).toHaveAttribute("readonly");
		expect(await saveButton()).toBeDisabled();
	});

	test("keeps Salvar off while the trimmed name equals the saved one, and turns it on at a real change", async () => {
		openProfile();

		await typeName(`  ${signedIn.user.name}   `);
		expect(await saveButton()).toBeDisabled();

		await typeName(`${signedIn.user.name} Lima`);
		expect(await saveButton()).toBeEnabled();
	});

	test("P6: a name under 3 letters once trimmed shows the rule while typing and keeps Salvar off", async () => {
		const { sent } = openProfile();

		await typeName("  ab ");

		expect(
			await screen.findByText("O nome precisa de pelo menos 3 letras."),
		).toBeInTheDocument();
		expect(await saveButton()).toBeDisabled();
		expect(sent).toEqual([]);
		await typeName("abc");
		expect(
			screen.queryByText("O nome precisa de pelo menos 3 letras."),
		).not.toBeInTheDocument();
		expect(await saveButton()).toBeEnabled();
	});

	test("stops typing at 120 characters", async () => {
		openProfile();

		await typeName("a".repeat(130));

		expect(await nameField()).toHaveValue("a".repeat(120));
	});

	test("P7: while saving, the button shows the spinner and takes no second tap", async () => {
		const { sent } = openProfile("/profile", { write: neverAnswers });

		await typeName("Ana Souza");
		await user.click(await saveButton());

		const button = await screen.findByRole("button", { name: /Salvar/ });
		await waitFor(() => expect(button).toBeDisabled());
		expect(
			within(button).getByRole("status", { hidden: true }),
		).toBeInTheDocument();
		await user.click(button);
		expect(sent).toEqual(["Ana Souza"]);
	});

	test.each([
		["a network failure", failure],
		["a 500", () => problem(500, "INTERNAL_ERROR")],
		["a 400 VALIDATION_FAILED", () => problem(400, "VALIDATION_FAILED")],
	])(
		"P8: %s shows the alert and leaves the form as it was",
		async (_name, write) => {
			openProfile("/profile", { write });

			await typeName("Ana Souza");
			await user.click(await saveButton());

			expect(await screen.findByRole("alert")).toHaveTextContent(SAVE_FAILED);
			expect(await nameField()).toHaveValue("Ana Souza");
			expect(await saveButton()).toBeEnabled();
			expect(screen.queryByText("Perfil salvo.")).not.toBeInTheDocument();
			const alertBox = screen.getByRole("alert");
			expect(
				screen
					.getByRole("textbox", { name: "E-mail" })
					.compareDocumentPosition(alertBox) & Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy();
			expect(
				alertBox.compareDocumentPosition(await saveButton()) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy();

			await user.type(await nameField(), "x");

			expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		},
	);

	test("saving shows Perfil salvo. and the new name in the header at once", async () => {
		const { sent } = openProfile();

		await typeName("  Ana Souza  ");
		await user.click(await saveButton());

		expect(await screen.findByText("Perfil salvo.")).toBeInTheDocument();
		expect(sent).toEqual(["Ana Souza"]);
		expect(
			await screen.findByRole("button", { name: "Conta de Ana Souza" }),
		).toBeInTheDocument();
		expect(await saveButton()).toBeDisabled();
		expect(await nameField()).toHaveValue("Ana Souza");
	});

	test("an answer that is not a profile counts as a failure", async () => {
		openProfile("/profile", { write: () => json({ unexpected: true }) });

		await typeName("Ana Souza");
		await user.click(await saveButton());

		expect(await screen.findByRole("alert")).toHaveTextContent(SAVE_FAILED);
	});
});
