import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { nameField, openProfile, typeName, user } from "@/test/profileApi";
import { signedIn } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const TITLE = "Sair sem salvar?";

const leaveButtons = [
	["the way back", () => screen.findByRole("link", { name: "Obras" })],
	["the logo", () => screen.findByRole("link", { name: "BluPrint, obras" })],
] as const;

async function pressSignOut() {
	await user.click(
		await screen.findByRole("button", {
			name: `Conta de ${signedIn.user.name}`,
		}),
	);
	await user.click(await screen.findByRole("menuitem", { name: "Sair" }));
}

describe("leaving Meu perfil with a change not saved", () => {
	afterEach(async () => {
		await waitFor(() =>
			expect(document.body).not.toHaveStyle("pointer-events: none"),
		);
		resetStubsAndToasts();
	});

	test.each(
		(["desktop", "phone"] as const).flatMap((viewport) =>
			leaveButtons.map(([name, press]) => [viewport, name, press] as const),
		),
	)(
		"P10 on %s: %s asks, and Continuar editando keeps what was typed",
		async (viewport, _name, press) => {
			const { router } = openProfile("/profile", { viewport });

			await typeName("Ana Souza");
			await user.click(await press());

			expect(await screen.findByText(TITLE)).toBeInTheDocument();
			expect(
				screen.getByText("O que você mudou no perfil se perde."),
			).toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Continuar editando" }),
			);

			await waitFor(() =>
				expect(screen.queryByText(TITLE)).not.toBeInTheDocument(),
			);
			expect(router.state.location.pathname).toBe("/profile");
			expect(await nameField()).toHaveValue("Ana Souza");
		},
	);

	test.each(leaveButtons)(
		"%s: Sair sem salvar leaves and discards",
		async (_name, press) => {
			const { router } = openProfile();

			await typeName("Ana Souza");
			await user.click(await press());
			await user.click(
				await screen.findByRole("button", { name: "Sair sem salvar" }),
			);

			await waitFor(() =>
				expect(router.state.location.pathname).toBe("/projects"),
			);
			await router.navigate({ to: "/profile" });
			expect(await nameField()).toHaveValue(signedIn.user.name);
		},
	);

	test("with nothing changed, or only spaces, leaving asks nothing", async () => {
		const { router } = openProfile();

		await typeName(`${signedIn.user.name}  `);
		await user.click(await screen.findByRole("link", { name: "Obras" }));

		await waitFor(() =>
			expect(router.state.location.pathname).toBe("/projects"),
		);
		expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
	});

	test("Sair in the menu asks the same way, and Continuar editando stays signed in", async () => {
		const { router } = openProfile();

		await typeName("Ana Souza");
		await pressSignOut();
		expect(await screen.findByText(TITLE)).toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Continuar editando" }),
		);

		await waitFor(() =>
			expect(screen.queryByText(TITLE)).not.toBeInTheDocument(),
		);
		expect(router.state.location.pathname).toBe("/profile");
		expect(await nameField()).toHaveValue("Ana Souza");
	});

	test("Sair in the menu with Sair sem salvar signs out", async () => {
		const { router } = openProfile();

		await typeName("Ana Souza");
		await pressSignOut();
		await user.click(
			await screen.findByRole("button", { name: "Sair sem salvar" }),
		);

		await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
	});

	test("Sair in the menu with nothing changed signs out without asking", async () => {
		const { router } = openProfile();

		await nameField();
		await pressSignOut();

		await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
		expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
	});
});
