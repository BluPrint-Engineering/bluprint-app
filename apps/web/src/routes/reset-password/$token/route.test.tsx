import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { PASSWORD_COMPROMISED_MESSAGE } from "@/features/auth/passwordMessages";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";

const TOKEN = "pR4mXq9ZtL2vB7nK1sW8cD3f";
const NEW_PASSWORD = "telhado-verde-sobre-laje-88";

function stubReset(
	session: typeof signedIn | null,
	...answers: (() => Promise<Response>)[]
) {
	const sent: unknown[] = [];
	const { fetchMock } = stubApi(session, {
		api: (url, init) => {
			if (url.pathname !== "/api/auth/reset-password") return;
			sent.push(JSON.parse(String(init?.body)));
			const answer = answers[sent.length - 1] ?? answers.at(-1);
			return answer?.();
		},
	});
	const signOuts = () =>
		fetchMock.mock.calls.filter(([input]) =>
			String(input).endsWith("/sign-out"),
		).length;
	return { sent, signOuts };
}

async function fillPasswords(password: string, confirmPassword: string) {
	await userEvent.type(await screen.findByLabelText("Senha nova"), password);
	await userEvent.type(
		screen.getByLabelText("Confirmar senha"),
		confirmPassword,
	);
}

async function save() {
	await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
}

describe("reset password route", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("S5 asks for the new password twice and confirms when they match", async () => {
		stubReset(null);

		renderAt(`/reset-password/${TOKEN}`);

		expect(await screen.findByText("Nova senha")).toBeInTheDocument();
		expect(
			screen.getByText("De 8 a 64 caracteres. Pode ser uma frase."),
		).toBeInTheDocument();
		expect(screen.queryByText("As senhas são iguais")).not.toBeInTheDocument();

		await fillPasswords(NEW_PASSWORD, NEW_PASSWORD);

		expect(screen.getByText("As senhas são iguais")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
	});

	test("different passwords show the phrase on Salvar, without locking the button or sending", async () => {
		const { sent } = stubReset(null, () => json({ status: true }));

		renderAt(`/reset-password/${TOKEN}`);
		await fillPasswords(NEW_PASSWORD, "telhado-verde-sobre-laje-89");

		expect(
			screen.queryByText("As senhas não são iguais."),
		).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();

		await save();

		expect(
			await screen.findByText("As senhas não são iguais."),
		).toBeInTheDocument();
		expect(sent).toEqual([]);
	});

	test("fixing Senha nova after the mismatch swaps the phrase for the green line", async () => {
		const { sent } = stubReset(null, () => json({ status: true }));

		renderAt(`/reset-password/${TOKEN}`);
		await fillPasswords(NEW_PASSWORD.slice(0, -1), NEW_PASSWORD);
		await save();
		expect(
			await screen.findByText("As senhas não são iguais."),
		).toBeInTheDocument();

		await userEvent.type(
			screen.getByLabelText("Senha nova"),
			NEW_PASSWORD.slice(-1),
		);

		expect(await screen.findByText("As senhas são iguais")).toBeInTheDocument();
		expect(
			screen.queryByText("As senhas não são iguais."),
		).not.toBeInTheDocument();
		expect(sent).toEqual([]);
	});

	test("saving with a session open signs out and opens Entrar with the notice", async () => {
		const { sent, signOuts } = stubReset(signedIn, () =>
			json({ status: true }),
		);

		const { router } = renderAt(`/reset-password/${TOKEN}`);
		await fillPasswords(NEW_PASSWORD, NEW_PASSWORD);
		await save();

		expect(await screen.findByText("Senha nova salva")).toBeInTheDocument();
		expect(router.state.location.pathname).toBe("/login");
		expect(router.state.location.search).toEqual({ reset: "done" });
		expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
		expect(sent).toEqual([{ token: TOKEN, newPassword: NEW_PASSWORD }]);
		expect(signOuts()).toBe(1);
	});

	test("a 400 INVALID_TOKEN shows S6, whose button asks for another link", async () => {
		stubReset(null, () => problem(400, "INVALID_TOKEN"));

		const { router } = renderAt(`/reset-password/${TOKEN}`);
		await fillPasswords(NEW_PASSWORD, NEW_PASSWORD);
		await save();

		expect(await screen.findByText("Este link venceu")).toBeInTheDocument();
		expect(
			screen.getByText("O link de nova senha vale 1 hora."),
		).toBeInTheDocument();
		expect(screen.queryByLabelText("Senha nova")).not.toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("link", { name: "Pedir outro link" }),
		);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/forgot-password");
		});
	});

	test("a breached password shows its phrase, and the next try, with the link spent, shows S6", async () => {
		stubReset(
			null,
			() => problem(400, "PASSWORD_COMPROMISED"),
			() => problem(400, "INVALID_TOKEN"),
		);

		renderAt(`/reset-password/${TOKEN}`);
		await fillPasswords(NEW_PASSWORD, NEW_PASSWORD);
		await save();

		expect(
			await screen.findByText(PASSWORD_COMPROMISED_MESSAGE),
		).toBeInTheDocument();

		await save();

		expect(await screen.findByText("Este link venceu")).toBeInTheDocument();
	});

	test.each([
		["a dropped connection", () => Promise.reject(new TypeError("offline"))],
		["a 500", () => json({ type: "about:blank", status: 500 }, 500)],
	])("%s asks to try again and keeps the form", async (_case, answer) => {
		stubReset(null, answer);

		renderAt(`/reset-password/${TOKEN}`);
		await fillPasswords(NEW_PASSWORD, NEW_PASSWORD);
		await save();

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível salvar a senhaTente de novo.",
		);
		expect(screen.getByLabelText("Senha nova")).toHaveValue(NEW_PASSWORD);
	});
});
