import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const user = userEvent.setup({ delay: null });
function openPassword(status = 200, code = "") {
	const sent: unknown[] = [];
	stubApi(signedIn, {
		api: (url, init) => {
			if (url.pathname !== "/api/auth/change-password") return undefined;
			sent.push(JSON.parse(String(init?.body)));
			return status === 200
				? json({ token: "token", user: signedIn.user })
				: json({ code, message: "Error" }, status);
		},
	});
	return { ...renderAt("/profile/password"), sent };
}
async function fill(current: string, password: string, confirmation: string) {
	await user.type(await screen.findByLabelText("Senha atual"), current);
	await user.type(screen.getByLabelText("Nova senha"), password);
	await user.type(screen.getByLabelText("Confirmar senha"), confirmation);
}
async function save() {
	await user.click(screen.getByRole("button", { name: "Salvar senha" }));
}

describe("Trocar senha (#591)", () => {
	afterEach(resetStubsAndToasts);
	test("S1 shows fields, back link and session warning", async () => {
		openPassword();
		expect(
			await screen.findByRole("heading", { name: "Trocar senha" }),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Meu perfil" })).toHaveAttribute(
			"href",
			"/profile",
		);
		expect(
			screen.getByText("Os outros aparelhos saem da conta."),
		).toBeInTheDocument();
	});
	test("S2 validates an empty current password on submit", async () => {
		openPassword();
		await screen.findByRole("heading", { name: "Trocar senha" });
		await save();
		expect(
			await screen.findByText("Digite a senha atual."),
		).toBeInTheDocument();
	});
	test("S3 validates a short password", async () => {
		openPassword();
		await fill("senha atual", "curta", "curta");
		await save();
		expect(
			await screen.findByText("A senha precisa de pelo menos 8 caracteres."),
		).toBeInTheDocument();
	});
	test("S4 reports different passwords", async () => {
		openPassword();
		await fill("senha atual", "senha comprida", "senha diferente");
		await save();
		expect(
			await screen.findByText("As senhas não são iguais."),
		).toBeInTheDocument();
	});
	test("S5 confirms equal passwords", async () => {
		openPassword();
		await fill("senha atual", "senha comprida", "senha comprida");
		expect(await screen.findByText("As senhas são iguais")).toBeInTheDocument();
	});
	test("S6 sends revocation and returns to profile with notice", async () => {
		const { sent } = openPassword();
		await fill("senha atual", "senha comprida", "senha comprida");
		await save();
		expect(
			await screen.findByText(
				"Senha trocada. Os outros aparelhos saíram da conta.",
			),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("heading", { name: "Meu perfil" }),
		).toBeInTheDocument();
		expect(sent).toEqual([
			{
				currentPassword: "senha atual",
				newPassword: "senha comprida",
				revokeOtherSessions: true,
			},
		]);
	});
	test("leaving with filled fields discards them without a warning (#591)", async () => {
		openPassword();
		await fill("senha atual", "senha comprida", "senha comprida");
		await user.click(screen.getByRole("link", { name: "Meu perfil" }));
		await screen.findByRole("heading", { name: "Meu perfil" });
		expect(screen.queryByText("Sair sem salvar?")).not.toBeInTheDocument();
		await user.click(screen.getByRole("link", { name: "Trocar senha" }));
		expect(await screen.findByLabelText("Senha atual")).toHaveValue("");
	});
	test("a network failure preserves the fields (#591)", async () => {
		stubApi(signedIn, {
			api: (url) =>
				url.pathname === "/api/auth/change-password"
					? Promise.reject(new TypeError("Network failure"))
					: undefined,
		});
		renderAt("/profile/password");
		await fill("senha atual", "senha comprida", "senha comprida");
		await save();
		expect(
			await screen.findByText(
				"Não foi possível trocar a senha. Tente de novo.",
			),
		).toBeInTheDocument();
		expect(screen.getByLabelText("Nova senha")).toHaveValue("senha comprida");
	});
	test("expired session returns to empty fields without keeping passwords (#591)", async () => {
		localStorage.clear();
		const stub = stubApi(signedIn, {
			api: (url) => {
				if (url.pathname !== "/api/auth/change-password") return undefined;
				stub.setSession(null);
				return json({ code: "UNAUTHORIZED", message: "Unauthorized" }, 401);
			},
		});
		const { router } = renderAt("/profile/password");
		await fill("senha atual", "senha comprida", "senha comprida");
		await save();
		await screen.findByRole("button", { name: "Entrar" });
		expect(JSON.stringify(localStorage)).not.toContain("senha comprida");
		expect(JSON.stringify(localStorage)).not.toContain("senha atual");
		await user.type(screen.getByLabelText("E-mail"), signedIn.user.email);
		await user.type(
			screen.getByLabelText("Senha", { exact: true }),
			"senha antiga",
		);
		await user.click(screen.getByRole("button", { name: "Entrar" }));
		expect(await screen.findByLabelText("Senha atual")).toHaveValue("");
		expect(screen.getByLabelText("Nova senha")).toHaveValue("");
		expect(router.state.location.pathname).toBe("/profile/password");
	});
	test.each([
		["INVALID_PASSWORD", "Senha atual", "Senha incorreta."],
		[
			"PASSWORD_TOO_GUESSABLE",
			"Nova senha",
			"Essa senha é fácil de adivinhar. Evite senhas comuns, sequências e o seu nome ou e-mail.",
		],
	])("shows 400 %s on %s and nowhere else", async (code, field, message) => {
		openPassword(400, code);
		await fill("senha atual", "senha comprida", "senha comprida");
		await save();
		await screen.findByText(message);
		expect(screen.getByLabelText(field)).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(
			screen.getAllByRole("alert").map((alert) => alert.textContent),
		).toEqual([message]);
		expect(screen.getByLabelText("Senha atual")).toHaveValue("senha atual");
	});
	test.each([
		[
			429,
			"TOO_MANY_REQUESTS",
			"Muitas tentativas seguidas. Espere 1 minuto e tente de novo.",
		],
		[500, "INTERNAL_ERROR", "Não foi possível trocar a senha. Tente de novo."],
	])(
		"shows %s %s above the button, not on a field",
		async (status, code, message) => {
			openPassword(status, code);
			await fill("senha atual", "senha comprida", "senha comprida");
			await save();
			await screen.findByText(message);
			expect(
				screen.getAllByRole("alert").map((alert) => alert.textContent),
			).toEqual([message]);
			for (const field of ["Senha atual", "Nova senha", "Confirmar senha"])
				expect(screen.getByLabelText(field)).not.toHaveAttribute(
					"aria-invalid",
					"true",
				);
			expect(screen.getByLabelText("Senha atual")).toHaveValue("senha atual");
		},
	);
});
