const MAILPIT = "http://localhost:8025";
const NEW_PASSWORD = "telhado-verde-sobre-laje-88";
const SECOND_PASSWORD = "telhado-verde-sobre-laje-99";
const GUESSABLE_PASSWORD = "bluprint123";

function mailbox(expect, linkPrefix: string) {
	const idsTo = async (address: string): Promise<string[]> => {
		const query = new URLSearchParams({ query: `to:"${address}"` });
		const { messages } = await (await fetch(`${MAILPIT}/api/v1/search?${query}`)).json();
		return messages
			.filter((message) => message.To.some((to) => to.Address.toLowerCase() === address.toLowerCase()))
			.map((message) => message.ID);
	};
	// Every checkout shares one Mailpit inbox: a link of this instance starts with its own web URL, and one sent
	// before the request (the other device's run) is already in `seen`.
	const newLink = async (address: string, seen: string[]) => {
		let found: { id: string; link: string } | undefined;
		await expect
			.poll(
				async () => {
					for (const id of await idsTo(address)) {
						if (seen.includes(id)) continue;
						const { Text } = await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json();
						const link = Text.split(/\s+/).find((word: string) => word.startsWith(linkPrefix));
						if (link) found = { id, link };
					}
					return found !== undefined;
				},
				{ timeout: 10_000 },
			)
			.toBe(true);
		return found!;
	};
	const remove = (ids: string[]) =>
		fetch(`${MAILPIT}/api/v1/messages`, {
			method: "DELETE",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ IDs: ids }),
		});
	return { idsTo, newLink, remove };
}

function screens(page, expect) {
	return {
		requestLink: async (email: string) => {
			await page.getByLabel("E-mail").fill(email);
			await page.getByRole("button", { name: "Enviar link" }).click();
		},
		expectLinkSent: async (email: string) => {
			await expect(page.getByText("Confira seu e-mail")).toBeVisible();
			await expect(page.getByText(`Se houver uma conta com ${email}, o link chega em alguns minutos.`)).toBeVisible();
		},
		fillPasswords: async (password: string, confirmPassword: string) => {
			await page.getByLabel("Senha nova").fill(password);
			await page.getByLabel("Confirmar senha").fill(confirmPassword);
		},
		save: () => page.getByRole("button", { name: "Salvar" }).click(),
		signIn: async (email: string, password: string) => {
			await page.getByLabel("E-mail").fill(email);
			await page.getByLabel("Senha", { exact: true }).fill(password);
			await page.getByRole("button", { name: "Entrar" }).click();
		},
		expectPasswordSaved: async () => {
			await expect(page).toHaveURL("/login?reset=done");
			await expect(page.getByText("Senha nova salva")).toBeVisible();
		},
	};
}

export default async function forgotPassword({ page, shot, expect, accounts, baseURL }) {
	const mail = mailbox(expect, `${baseURL}/reset-password/`);
	const ui = screens(page, expect);
	const email = accounts.ADMIN_EMAIL;
	const unknownEmail = `ninguem-${Date.now()}@horizonte.test`;
	// An input fades its border and text colour for 150 ms after its error clears: a capture inside that fade shows a
	// field that is no longer invalid still red.
	const settledShot = async (name: string) => {
		await page.waitForFunction(() =>
			document.getAnimations().every((animation) => animation.playState !== "running"),
		);
		return shot(name);
	};

	await page.goto("/login");
	await expect(page.getByRole("link", { name: "Esqueci minha senha" })).toBeVisible();
	await settledShot("s1-login");
	await page.getByRole("link", { name: "Esqueci minha senha" }).click();
	await expect(page).toHaveURL("/forgot-password");
	await expect(page.getByText("O link para criar uma senha nova chega no seu e-mail.")).toBeVisible();
	await settledShot("s2-forgot-password");

	await ui.requestLink(unknownEmail);
	await ui.expectLinkSent(unknownEmail);
	await settledShot("s3-no-account");
	await page.getByRole("link", { name: "Voltar para Entrar" }).click();
	await expect(page).toHaveURL("/login");
	await page.getByRole("link", { name: "Esqueci minha senha" }).click();
	const seen = await mail.idsTo(email);
	await ui.requestLink(email);
	await ui.expectLinkSent(email);
	await settledShot("s3-account");

	const first = await mail.newLink(email, seen);
	expect(await mail.idsTo(unknownEmail)).toEqual([]);
	await page.goto(`${MAILPIT}/view/${first.id}.html`);
	await settledShot("s4-email");

	await page.goto(first.link);
	await expect(page.getByText("De 8 a 64 caracteres. Pode ser uma frase.")).toBeVisible();
	await settledShot("s5-new-password");
	await ui.fillPasswords(NEW_PASSWORD, `${NEW_PASSWORD}-9`);
	await ui.save();
	await expect(page.getByText("As senhas não são iguais.")).toBeVisible();
	await settledShot("s5-passwords-differ");
	await ui.fillPasswords(GUESSABLE_PASSWORD, GUESSABLE_PASSWORD);
	await ui.save();
	await expect(page.getByText("Essa senha é fácil de adivinhar.", { exact: false })).toBeVisible();
	await settledShot("s5-guessable");
	await ui.fillPasswords(NEW_PASSWORD, NEW_PASSWORD);
	await expect(page.getByText("As senhas são iguais")).toBeVisible();
	await settledShot("s5-passwords-match");
	await ui.save();
	await ui.expectPasswordSaved();
	await settledShot("s1-password-saved");

	await ui.signIn(email, accounts.SEED_PASSWORD);
	await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
	await ui.signIn(email, NEW_PASSWORD);
	await expect(page).toHaveURL("/projects");

	const seenAgain = await mail.idsTo(email);
	await page.goto("/forgot-password");
	await ui.requestLink(email);
	await ui.expectLinkSent(email);
	const second = await mail.newLink(email, seenAgain);
	await page.goto(second.link);
	await ui.fillPasswords(SECOND_PASSWORD, SECOND_PASSWORD);
	await ui.save();
	await ui.expectPasswordSaved();
	expect(await (await page.request.get("/api/auth/get-session")).json()).toBeNull();
	await settledShot("signed-in-save-lands-on-login");

	await page.goto(first.link);
	await ui.fillPasswords(NEW_PASSWORD, NEW_PASSWORD);
	await ui.save();
	await expect(page.getByText("Este link venceu")).toBeVisible();
	await settledShot("s6-link-expired");
	await page.getByRole("link", { name: "Pedir outro link" }).click();
	await expect(page).toHaveURL("/forgot-password");

	await ui.requestLink(email);
	await expect(page.getByRole("alert")).toContainText("Muitos pedidos seguidos. Espere 1 hora e tente de novo.");
	await expect(page.getByLabel("E-mail")).toHaveValue(email);
	await settledShot("request-rate-limited");

	await mail.remove([first.id, second.id]);
}
