import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json, problem, renderAt, stubApi } from "@/test/renderApp";

const SAME_ANSWER = {
	status: true,
	message:
		"If this email exists in our system, check your email for the reset link",
};

function stubLinkRequest(answer: () => Promise<Response>) {
	const sent: unknown[] = [];
	stubApi(null, {
		api: (url, init) => {
			if (url.pathname !== "/api/auth/request-password-reset") return;
			sent.push(JSON.parse(String(init?.body)));
			return answer();
		},
	});
	return sent;
}

async function requestLink(email: string) {
	await userEvent.type(await screen.findByLabelText("E-mail"), email);
	await userEvent.click(screen.getByRole("button", { name: "Enviar link" }));
}

describe("forgot password route", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("S2 asks for the e-mail, with a way back to Entrar", async () => {
		stubApi(null);

		const { router } = renderAt("/forgot-password");

		expect(await screen.findByText("Esqueci minha senha")).toBeInTheDocument();
		expect(
			screen.getByText("O link para criar uma senha nova chega no seu e-mail."),
		).toBeInTheDocument();
		expect(screen.getByLabelText("E-mail")).toHaveAttribute(
			"placeholder",
			"voce@construtora.com.br",
		);
		expect(
			screen.getByRole("button", { name: "Enviar link" }),
		).toBeInTheDocument();

		await userEvent.click(screen.getByRole("link", { name: "Entrar" }));

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/login");
		});
	});

	test.each([
		["an account", "ana.lima@horizonte.test"],
		["no account", "ninguem@horizonte.test"],
	])("S3 answers the same for an e-mail with %s", async (_case, email) => {
		const sent = stubLinkRequest(() => json(SAME_ANSWER));

		const { router } = renderAt("/forgot-password");
		await requestLink(email);

		expect(await screen.findByText("Confira seu e-mail")).toBeInTheDocument();
		expect(
			screen.getByText(
				(_text, element) =>
					element?.tagName === "P" &&
					element.textContent ===
						`Se houver uma conta com ${email}, o link chega em alguns minutos.`,
			),
		).toBeInTheDocument();
		expect(sent).toEqual([{ email }]);

		await userEvent.click(
			screen.getByRole("link", { name: "Voltar para Entrar" }),
		);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/login");
		});
	});

	test("a 429 asks to wait an hour and keeps the typed e-mail", async () => {
		stubLinkRequest(() =>
			json(
				{ type: "about:blank", title: "Too Many Requests", status: 429 },
				429,
			),
		);

		renderAt("/forgot-password");
		await requestLink("ana.lima@horizonte.test");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível enviar o linkMuitos pedidos seguidos. Espere 1 hora e tente de novo.",
		);
		expect(screen.getByLabelText("E-mail")).toHaveValue(
			"ana.lima@horizonte.test",
		);
		expect(screen.queryByText("Confira seu e-mail")).not.toBeInTheDocument();
	});

	test.each([
		["a dropped connection", () => Promise.reject(new TypeError("offline"))],
		["a server error", () => problem(500, "INTERNAL_SERVER_ERROR")],
	])(
		"%s asks to check the connection and keeps the form",
		async (_case, answer) => {
			stubLinkRequest(answer);

			renderAt("/forgot-password");
			await requestLink("ana.lima@horizonte.test");

			expect(await screen.findByRole("alert")).toHaveTextContent(
				"Não foi possível enviar o linkConfira sua conexão e tente de novo.",
			);
			expect(screen.getByLabelText("E-mail")).toHaveValue(
				"ana.lima@horizonte.test",
			);
		},
	);
});
