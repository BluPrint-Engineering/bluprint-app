import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { readSessionDraft } from "@/features/auth/sessionDraft";
import {
	json,
	organization,
	problem,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { setViewport } from "@/test/viewport";

const user = userEvent.setup({ delay: null });
function setup(response: () => Promise<Response>, admin = false) {
	setViewport("desktop");
	const stub = stubApi(signedIn, {
		organization: { ...organization, role: admin ? "admin" : "manager" },
		api: (url) => {
			if (url.pathname === "/api/me/deletion") return response();
			if (url.pathname === "/api/organization/people")
				return json({
					people: [
						{
							userId: signedIn.user.id,
							name: signedIn.user.name,
							email: signedIn.user.email,
							role: "admin",
							projects: [],
						},
					],
				});
		},
	});
	return { ...renderAt("/profile"), ...stub };
}
async function open() {
	await user.click(
		await screen.findByRole("button", { name: "Excluir minha conta" }),
	);
	return within(await screen.findByRole("alertdialog"));
}
describe("DeleteAccount (#592)", () => {
	afterEach(resetStubsAndToasts);
	test("X1: names the company and keeps Excluir conta off", async () => {
		setup(() => problem(500, "INTERNAL_ERROR"));
		const dialog = await open();
		expect(
			dialog.getByText(
				`Você sai da ${organization.name} e de todas as obras. Nos pins e comentários, seu nome vira Ex-integrante.`,
			),
		).toBeInTheDocument();
		expect(
			dialog.getByRole("button", { name: "Excluir conta" }),
		).toBeDisabled();
	});
	test("X2: a typed password turns Excluir conta on", async () => {
		setup(() => problem(500, "INTERNAL_ERROR"));
		const dialog = await open();
		await user.type(dialog.getByLabelText("Sua senha"), "senha");
		expect(dialog.getByRole("button", { name: "Excluir conta" })).toBeEnabled();
	});
	test("X3: incorrect password keeps the dialog open", async () => {
		setup(() => problem(400, "INVALID_PASSWORD"));
		const dialog = await open();
		await user.type(dialog.getByLabelText("Sua senha"), "senha");
		await user.click(dialog.getByRole("button", { name: "Excluir conta" }));
		expect(await dialog.findByText("Senha incorreta.")).toBeInTheDocument();
	});
	test("X4: the sole admin is sent to Pessoas", async () => {
		const { router } = setup(() => problem(500, "INTERNAL_ERROR"), true);
		const dialog = await open();
		expect(dialog.getByText("Você é o único admin")).toBeInTheDocument();
		await user.click(dialog.getByRole("button", { name: "Ir para Pessoas" }));
		await waitFor(() => expect(router.state.location.pathname).toBe("/people"));
	});
	test("a 409 switches to the admin warning", async () => {
		setup(() => problem(409, "ONLY_ADMIN"));
		const dialog = await open();
		await user.type(dialog.getByLabelText("Sua senha"), "senha");
		await user.click(dialog.getByRole("button", { name: "Excluir conta" }));
		expect(await screen.findByText("Você é o único admin")).toBeInTheDocument();
		expect(screen.queryByText("Excluir sua conta?")).not.toBeInTheDocument();
	});
	test("successful deletion clears the session and opens login", async () => {
		const { router, setSession, queryClient, fetchMock } = setup(() => {
			setSession(null);
			return Promise.resolve(new Response(null, { status: 204 }));
		});
		const dialog = await open();
		await user.type(dialog.getByLabelText("Sua senha"), "senha");
		await user.click(dialog.getByRole("button", { name: "Excluir conta" }));
		await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
		expect(queryClient.getQueryData(["session"])).not.toEqual(signedIn);
		expect(
			fetchMock.mock.calls.some(([url]) => String(url).includes("sign-out")),
		).toBe(false);
	});
	test("a 401 returns to login without a password draft", async () => {
		const { router, setSession } = setup(() => {
			setSession(null);
			return problem(401, "UNAUTHORIZED");
		});
		const dialog = await open();
		await user.type(dialog.getByLabelText("Sua senha"), "senha");
		await user.click(dialog.getByRole("button", { name: "Excluir conta" }));
		await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
		expect(readSessionDraft(signedIn.user.id, "/profile")).toBeUndefined();
	});
	test("a network failure keeps the dialog open", async () => {
		setup(() => Promise.reject(new TypeError("Failed to fetch")));
		const dialog = await open();
		await user.type(dialog.getByLabelText("Sua senha"), "senha");
		await user.click(dialog.getByRole("button", { name: "Excluir conta" }));
		expect(
			await dialog.findByText(
				"Não foi possível excluir a conta. Tente de novo.",
			),
		).toBeInTheDocument();
	});
	test("a 429 keeps the dialog and explains the delay", async () => {
		setup(() => problem(429, "TOO_MANY_REQUESTS"));
		const dialog = await open();
		await user.type(dialog.getByLabelText("Sua senha"), "senha");
		await user.click(dialog.getByRole("button", { name: "Excluir conta" }));
		expect(
			await dialog.findByText(
				"Muitas tentativas seguidas. Espere 1 minuto e tente de novo.",
			),
		).toBeInTheDocument();
	});
});
