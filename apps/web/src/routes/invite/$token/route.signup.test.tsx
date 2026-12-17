import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	closedInvite,
	EMAIL,
	holdResponse,
	LINK,
	LOOKUP,
	noContent,
	ORG,
	openInvite,
	SIGN_UP,
	setup,
	TOKEN,
} from "@/test/inviteLink";
import { json, problem } from "@/test/renderApp";

const NAME = "Marina Dias";
const PASSWORD = "primavera-de-andaimes-na-laje-24";
const SIGN_UP_BUTTON = "Criar conta e entrar";
const TERMS_LABEL = "Aceito os termos de uso e a política de privacidade";
const MATCH = "As senhas são iguais";
async function fillSignUp({
	password = PASSWORD,
	confirm = PASSWORD,
	name = NAME,
}: {
	password?: string;
	confirm?: string;
	name?: string;
} = {}) {
	if (name)
		await userEvent.type(await screen.findByLabelText("Nome completo"), name);
	if (password)
		await userEvent.type(
			screen.getByLabelText("Senha", { exact: true }),
			password,
		);
	if (confirm)
		await userEvent.type(screen.getByLabelText("Confirmar senha"), confirm);
}

async function submitSignUp() {
	await userEvent.click(screen.getByRole("button", { name: SIGN_UP_BUTTON }));
}

const termsCheckbox = () => screen.getByRole("checkbox", { name: TERMS_LABEL });

describe("invite link sign-up (#87)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("C2 shows the inviter, organization, single invitation role and locked e-mail", async () => {
		setup();
		expect(
			await screen.findByRole("heading", { name: "Criar sua conta" }),
		).toBeVisible();
		expect(screen.getByText("Rafael Souza").closest("aside")).toHaveTextContent(
			ORG,
		);
		const chips = within(
			screen.getByRole("list", { name: "O convite" }),
		).getAllByRole("listitem");
		expect(chips.map((chip) => chip.textContent)).toEqual([
			"Assistente",
			"Residencial Aurora",
		]);
		expect(screen.getByLabelText("E-mail")).toHaveValue(EMAIL);
		expect(screen.getByLabelText("E-mail")).toHaveAttribute("readonly");
		expect(screen.getByText("Como aparece nos relatórios")).toBeVisible();
		expect(
			screen.getByText("De 8 a 64 caracteres. Pode ser uma frase."),
		).toBeVisible();
	});

	test.each([
		["admin", ["Admin", "Todas as obras"]],
		["assistant", ["Assistente"]],
	] as const)(
		"shows only the appropriate chips on a %s invitation without projects",
		async (role, labels) => {
			setup({ answer: () => json(openInvite({ role, projects: [] })) });
			const list = await screen.findByRole("list", { name: "O convite" });
			expect(
				within(list)
					.getAllByRole("listitem")
					.map((chip) => chip.textContent),
			).toEqual(labels);
		},
	);

	test("C2c opens both documents without submitting, toggling consent or losing fields", async () => {
		const { traffic } = setup();
		await fillSignUp();
		for (const [label, title, text] of [
			[
				"termos de uso",
				"Termos de uso",
				"Os termos de uso do BluPrint estão em elaboração.",
			],
			[
				"política de privacidade",
				"Política de privacidade",
				"A política de privacidade do BluPrint está em elaboração.",
			],
		] as const) {
			const opener = screen.getByRole("button", { name: label });
			await userEvent.click(opener);
			const dialog = await screen.findByRole("dialog", { name: title });
			expect(within(dialog).getByText(text)).toBeVisible();
			await userEvent.click(
				within(dialog).getByRole("button", { name: "Fechar" }),
			);
			await waitFor(() => expect(opener).toHaveFocus());
			for (const [field, value] of [
				["Nome completo", NAME],
				["Senha", PASSWORD],
				["Confirmar senha", PASSWORD],
			] as const) {
				expect(screen.getByLabelText(field, { exact: true })).toHaveValue(
					value,
				);
			}
			expect(termsCheckbox()).not.toBeChecked();
		}
		expect(traffic.filter(({ url }) => url === SIGN_UP)).toEqual([]);
	});

	test("C3 confirms matching passwords without exposing them", async () => {
		setup();
		await fillSignUp();
		expect(screen.getByText(MATCH)).toBeVisible();
		expect(screen.getByLabelText("Senha", { exact: true })).toHaveAttribute(
			"type",
			"password",
		);
	});

	test("C4 shows the four local errors on submit and keeps the button available", async () => {
		const { traffic } = setup();
		await screen.findByRole("button", { name: SIGN_UP_BUTTON });
		await userEvent.type(
			screen.getByLabelText("Senha", { exact: true }),
			"curta",
		);
		for (const phrase of [
			"Informe o seu nome completo.",
			"A senha precisa de pelo menos 8 caracteres.",
			"As senhas não são iguais.",
			"Aceite os termos para continuar.",
		] as const) {
			expect(screen.queryByText(phrase)).not.toBeInTheDocument();
		}
		await submitSignUp();
		for (const phrase of [
			"Informe o seu nome completo.",
			"A senha precisa de pelo menos 8 caracteres.",
			"As senhas não são iguais.",
			"Aceite os termos para continuar.",
		] as const) {
			expect(screen.getByText(phrase)).toBeVisible();
		}
		expect(traffic.filter(({ url }) => url === SIGN_UP)).toEqual([]);
		expect(screen.getByRole("button", { name: SIGN_UP_BUTTON })).toBeEnabled();
	});

	test("C5 blocks another submit in flight; a network failure leaves the form filled", async () => {
		const response = holdResponse();
		setup({ signUp: () => response.promise });
		await fillSignUp();
		await userEvent.click(termsCheckbox());
		await submitSignUp();
		expect(
			screen.getByRole("button", { name: "Criando conta…" }),
		).toBeDisabled();
		response.reject(new TypeError("Failed to fetch"));
		expect(
			await screen.findByText("Não foi possível criar a conta"),
		).toBeVisible();
		expect(screen.getByLabelText("Nome completo")).toHaveValue(NAME);
		expect(screen.getByLabelText("Senha", { exact: true })).toHaveValue(
			PASSWORD,
		);
		expect(termsCheckbox()).toBeChecked();
	});

	test("C13 posts the token only in the request body, then replaces the link and welcomes the new member", async () => {
		const { traffic, router, fetchMock } = setup({
			signUp: noContent,
			authenticated: true,
		});
		await fillSignUp();
		await userEvent.click(termsCheckbox());
		await submitSignUp();
		expect(await screen.findByText(`Você entrou na ${ORG}`)).toBeVisible();
		expect(router.state.location.pathname).toBe("/projects");
		expect(router.history.length).toBe(1);
		expect(
			traffic.filter(({ url }) => url.startsWith("/api/invitations/")),
		).toEqual([
			{ url: LOOKUP, method: "POST", body: { token: TOKEN } },
			{
				url: SIGN_UP,
				method: "POST",
				body: { token: TOKEN, name: NAME, password: PASSWORD },
			},
		]);
		expect(
			fetchMock.mock.calls.every(([url]) => !String(url).includes(TOKEN)),
		).toBe(true);
	});

	test.each([
		["ACCOUNT_ALREADY_EXISTS", "E-mail"],
		["INVITATION_NOT_OPEN", "Este convite foi cancelado"],
	] as const)(
		"the sign-up conflict %s changes the screen without putting the token into an API URL",
		async (code, expected) => {
			let checked = false;
			const { traffic, router } = setup({
				answer: () => {
					const state = checked ? closedInvite("cancelled") : openInvite();
					checked = true;
					return json(state);
				},
				signUp: () => problem(409, code),
			});
			await fillSignUp();
			await userEvent.click(termsCheckbox());
			await submitSignUp();
			if (code === "ACCOUNT_ALREADY_EXISTS") {
				expect(
					await screen.findByRole("button", { name: "Entrar" }),
				).toBeVisible();
				expect(screen.getByLabelText(expected)).toHaveValue(EMAIL);
				expect(traffic.filter(({ url }) => url === LOOKUP)).toHaveLength(1);
			} else {
				expect(await screen.findByText(expected)).toBeVisible();
				expect(traffic.filter(({ url }) => url === LOOKUP)).toHaveLength(2);
			}
			expect(router.state.location.pathname).toBe(LINK);
		},
	);

	test("shows the API password-policy phrase in the password field", async () => {
		setup({ signUp: () => problem(400, "PASSWORD_COMPROMISED") });
		await fillSignUp();
		await userEvent.click(termsCheckbox());
		await submitSignUp();
		expect(
			await screen.findByText(
				"Essa senha já apareceu em vazamentos de outros sites. Escolha outra.",
			),
		).toBeVisible();
		expect(screen.getByLabelText("Senha", { exact: true })).toHaveAttribute(
			"aria-invalid",
			"true",
		);
	});
});
