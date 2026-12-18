const MAILPIT = "http://localhost:8025";
const NAME = "Marina Dias";
const PASSWORD = "telha-de-ceramica-com-arvores-na-laje-78";
const ORG = "Construtora Horizonte";
const PROJECTS = ["Residencial Jardins", "Edifício Aurora"];
const LOOKUP = "**/api/invitations/lookup";
const SIGN_UP = "**/api/invitations/sign-up";
const DECLINE = "**/api/invitations/*/decline";

function mailbox(expect, linkPrefix: string) {
	const idsTo = async (address: string): Promise<string[]> => {
		const query = new URLSearchParams({ query: `to:"${address}"` });
		const { messages } = await (await fetch(`${MAILPIT}/api/v1/search?${query}`)).json();
		return messages
			.filter((message) => message.To.some((to) => to.Address.toLowerCase() === address.toLowerCase()))
			.map((message) => message.ID);
	};
	// Every checkout shares one Mailpit inbox: a link of this instance starts with its own web URL, and one sent
	// before the invitation (the other device's run) is already in `seen`.
	const newLink = async (address: string, seen: string[]) => {
		let link: string | undefined;
		await expect
			.poll(
				async () => {
					for (const id of await idsTo(address)) {
						if (seen.includes(id)) continue;
						const { Text } = await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json();
						link = Text.split(/\s+/).find((word: string) => word.startsWith(linkPrefix)) ?? link;
					}
					return link !== undefined;
				},
				{ timeout: 10_000 },
			)
			.toBe(true);
		return link!;
	};
	const removeNew = async (address: string, seen: string[]) => {
		const IDs = (await idsTo(address)).filter((id) => !seen.includes(id));
		if (IDs.length === 0) return;
		await fetch(`${MAILPIT}/api/v1/messages`, {
			method: "DELETE",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ IDs }),
		});
	};
	return { idsTo, newLink, removeNew };
}

function screens(page, expect, accounts) {
	const heading = (name: string) => page.getByRole("heading", { name, exact: true });
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const field = (name: string) => page.getByLabel(name, { exact: true });
	return {
		heading,
		button,
		field,
		enter: async (password: string = accounts.SEED_PASSWORD) => {
			await field("Senha").fill(password);
			await button("Entrar").click();
		},
		expectLockedEmail: async (email: string) => {
			await expect(field("E-mail")).toHaveValue(email);
			await expect(field("E-mail")).not.toBeEditable();
		},
		expectArrival: async () => {
			await expect(page).toHaveURL("/projects");
			await expect(page.getByText(`Você entrou na ${ORG}`)).toBeVisible();
			for (const project of PROJECTS) await expect(page.getByRole("link", { name: new RegExp(project) })).toBeVisible();
		},
		watchApiAddresses: () => {
			const urls: string[] = [];
			const record = (request) => {
				if (new URL(request.url()).pathname.startsWith("/api/")) urls.push(request.url());
			};
			page.on("request", record);
			return (link: string) => {
				page.off("request", record);
				const token = link.split("/").at(-1)!;
				expect(urls.length).toBeGreaterThan(0);
				expect(urls.filter((url) => url.includes(token))).toEqual([]);
			};
		},
	};
}

async function signUpFromMail({ page, shot, note, expect, query, ui, invite }) {
	const email = `convite-${crypto.randomUUID()}@e2e.test`;
	const { link } = await invite(email);
	const checkAddresses = ui.watchApiAddresses();
	await page.goto("/forgot-password");
	await page.goto(link);
	await expect(ui.heading("Criar sua conta")).toBeVisible();
	await ui.expectLockedEmail(email);
	await shot("c2-sign-up");
	await ui.field("Senha").fill("curta");
	await ui.button("Criar conta e entrar").click();
	for (const text of ["Informe o seu nome completo.", "A senha precisa de pelo menos 8 caracteres.", "As senhas não são iguais.", "Aceite os termos para continuar."])
		await expect(page.getByText(text, { exact: true })).toBeVisible();
	await shot("c4-errors");
	await ui.field("Nome completo").fill(NAME);
	await ui.field("Senha").fill(PASSWORD);
	await ui.field("Confirmar senha").fill(PASSWORD);
	await expect(page.getByText("As senhas são iguais", { exact: true })).toBeVisible();
	for (const [name, title, text, file] of [
		["termos de uso", "Termos de uso", "Os termos de uso do BluPrint estão em elaboração.", "c2c-terms"],
		["política de privacidade", "Política de privacidade", "A política de privacidade do BluPrint está em elaboração.", "c2c-privacy"],
	]) {
		await ui.button(name).click();
		const dialog = page.getByRole("dialog", { name: title });
		await expect(dialog.getByText(text)).toBeVisible();
		await shot(file, { screenOnly: true });
		await dialog.getByRole("button", { name: "Fechar" }).click();
		await expect(dialog).toBeHidden();
		await expect(ui.field("Nome completo")).toHaveValue(NAME);
		await expect(ui.field("Confirmar senha")).toHaveValue(PASSWORD);
	}
	await page.getByRole("checkbox", { name: /Aceito os termos de uso/ }).check();
	await shot("c3-passwords-match");
	await page.route(SIGN_UP, (route) => route.abort("failed"), { times: 1 });
	await ui.button("Criar conta e entrar").click();
	await expect(page.getByText("Não foi possível criar a conta")).toBeVisible();
	await expect(ui.field("Nome completo")).toHaveValue(NAME);
	await expect(ui.field("Senha")).toHaveValue(PASSWORD);
	await shot("sign-up-failed");
	let release = () => {};
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route(SIGN_UP, async (route) => {
		await held;
		await route.continue();
	}, { times: 1 });
	await ui.button("Criar conta e entrar").click();
	await expect(ui.button("Criando conta…")).toBeDisabled();
	await shot("c5-creating");
	release();
	await ui.expectArrival();
	await shot("c13-projects-after-sign-up");
	expect(await query('SELECT u.email_verified FROM "user" u JOIN member m ON m.user_id = u.id WHERE u.email = $1', [email])).toEqual([
		{ email_verified: true },
	]);
	await page.goBack();
	await expect(page).toHaveURL("/forgot-password");
	checkAddresses(link);
	note("invite-sign-up: Mailpit link, locked e-mail, local errors, terms dialogs keep the fields, a failed send keeps them, the account joins with a verified e-mail and the notice; Back skips the link; no API address carries the token.");
}

async function existingAccount({ page, shot, note, expect, ui, invite, leaveOrganization, accounts }) {
	const email = accounts.MANAGER_EMAIL;
	await leaveOrganization(email);
	const { link } = await invite(email);
	const checkAddresses = ui.watchApiAddresses();
	await page.goto(link);
	await expect(ui.heading("Este convite é para outro e-mail")).toBeVisible();
	await expect(ui.button("Aceitar e entrar")).toHaveCount(0);
	await shot("other-email");
	await ui.button("Sair").click();
	await expect(ui.heading("Entrar")).toBeVisible();
	expect(await (await page.request.get("/api/auth/get-session")).json()).toBeNull();
	await ui.expectLockedEmail(email);
	await shot("c6-sign-in");
	await ui.enter("senha-incorreta");
	await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
	await ui.enter();
	await expect(ui.heading("Aceitar o convite?")).toBeVisible();
	await page.context().clearCookies();
	await ui.button("Aceitar e entrar").click();
	await expect(ui.heading("Entrar")).toBeVisible();
	await ui.expectLockedEmail(email);
	await shot("session-ended-sign-in");
	await ui.enter();
	await expect(ui.heading("Aceitar o convite?")).toBeVisible();
	await shot("c7-accept-or-decline");
	await ui.button("Aceitar e entrar").click();
	await ui.expectArrival();
	await shot("c13-projects-after-accept");
	await page.goBack();
	await expect(page).toHaveURL("/forgot-password");
	checkAddresses(link);
	await page.goto(link);
	await expect(ui.heading("Este convite já foi usado")).toBeVisible();
	await shot("c11-used");
	note("invite-other-email, invite-sign-in, invite-session-ended, invite-accept, invite-closed (used): Sair ends the other session, the wrong password stays, a session lost before Aceitar reopens Entrar, accepting lands on the projects with the notice, and the link then reads as used.");
}

async function declineAndCancel({ page, shot, note, expect, ui, invite, leaveOrganization, cancel, accounts }) {
	const email = accounts.ASSISTANT_EMAIL;
	await leaveOrganization(email);
	const { link } = await invite(email);
	await page.context().clearCookies();
	await page.goto(link);
	await ui.enter();
	await expect(ui.heading("Aceitar o convite?")).toBeVisible();
	await page.route(DECLINE, (route) => route.abort("failed"), { times: 1 });
	await ui.button("Recusar").click();
	await expect(page.getByText("Não foi possível responder ao convite.")).toBeVisible();
	await expect(page.getByText("Confira sua conexão e tente de novo.")).toBeVisible();
	await expect(ui.button("Aceitar e entrar")).toBeEnabled();
	await shot("response-failed");
	await ui.button("Recusar").click();
	await expect(page).toHaveURL("/projects");
	await expect(ui.heading("Obras")).toBeVisible();
	await expect(page.getByText("Nenhuma obra por aqui")).toBeVisible();
	await expect(page.getByText(`Você entrou na ${ORG}`)).toHaveCount(0);
	await shot("projects-after-decline");
	await page.goto(link);
	await expect(ui.heading("Este convite foi cancelado")).toBeVisible();
	await shot("c12-cancelled");
	const stale = await invite(email);
	await page.goto(stale.link);
	await expect(ui.heading("Aceitar o convite?")).toBeVisible();
	await cancel(stale.id);
	await ui.button("Aceitar e entrar").click();
	await expect(ui.heading("Este convite foi cancelado")).toBeVisible();
	await expect(ui.button("Aceitar e entrar")).toHaveCount(0);
	note("invite-decline, invite-closed (cancelled): a failed answer keeps both buttons, declining opens Obras with no notice, the link then reads as cancelled, and an invitation cancelled while open reads again instead of answering.");
}

async function otherOrganization({ page, shot, note, expect, ui, invite, accounts }) {
	const { link } = await invite(accounts.NO_UNITS_ADMIN_EMAIL);
	await page.context().clearCookies();
	await page.goto(link);
	await ui.enter();
	await expect(ui.heading("Este convite não pode ser aceito")).toBeVisible();
	await expect(ui.button("Aceitar e entrar")).toHaveCount(0);
	await shot("c9-other-organization");
	await page.getByRole("link", { name: "Ir para minhas obras" }).click();
	await expect(ui.heading("Obras")).toBeVisible();
	note("invite-other-organization: an account in another organization only gets Ir para minhas obras.");
}

async function linkStates({ page, shot, note, expect, ui, invite }) {
	const email = `convite-${crypto.randomUUID()}@e2e.test`;
	const replaced = await invite(email, "admin");
	const current = await invite(email, "admin");
	await page.context().clearCookies();
	await page.route(LOOKUP, (route) => route.abort("failed"), { times: 1 });
	await page.goto(replaced.link);
	await expect(ui.heading("Não foi possível abrir o convite.")).toBeVisible();
	await shot("load-failed");
	await ui.button("Tentar de novo").click();
	await expect(ui.heading("Este convite venceu")).toBeVisible();
	await expect(page.getByText("Peça um novo a quem convidou você.")).toBeVisible();
	await shot("c10-replaced");
	await page.goto("/invite/um-link-que-nunca-existiu");
	await expect(page.getByText("Peça um novo a quem convidou você.")).toBeVisible();
	await page.goto(current.link);
	await expect(page.getByRole("list", { name: "O convite" }).getByText("Todas as obras")).toBeVisible();
	await shot("admin-invitation-band");
	note("invite-closed (expired), invite-load-failed, invite-band: a failed read offers Tentar de novo, a replaced or unknown link reads as expired with no sender, and an admin invitation shows Todas as obras.");
}

export default async function inviteLink({ page, context, shot: anyShot, note, expect, query, accounts, baseURL }) {
	// A sheet, a toast and a field leaving its error colour move for a moment, and a capture inside that motion shows
	// them half drawn; a spinner or a loading pulse never stops, so only finite animations are awaited.
	const shot = async (name: string, options?: { screenOnly?: boolean }) => {
		await page.waitForFunction(() =>
			document
				.getAnimations()
				.every((animation) => animation.playState !== "running" || animation.effect?.getTiming().iterations === Infinity),
		);
		return anyShot(name, options);
	};
	const admin = await context.browser().newContext({ baseURL });
	const mail = mailbox(expect, `${baseURL}/invite/`);
	const seen = new Map<string, string[]>();
	const ui = screens(page, expect, accounts);
	try {
		const signIn = await admin.request.post("/api/auth/sign-in/email", {
			headers: { Origin: baseURL },
			data: { email: accounts.ADMIN_EMAIL, password: accounts.SEED_PASSWORD },
		});
		expect(signIn.ok()).toBe(true);
		const rows = await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE o.name = $1 AND p.name = ANY($2::text[])", [ORG, PROJECTS]);
		expect(rows).toHaveLength(PROJECTS.length);
		const invite = async (email: string, role: "assistant" | "admin" = "assistant") => {
			const before = await mail.idsTo(email);
			if (!seen.has(email)) seen.set(email, before);
			const response = await admin.request.post("/api/invitations", {
				data: { invitations: [{ email, role }], projectIds: role === "admin" ? [] : rows.map((row) => row.id) },
			});
			expect(response.status()).toBe(200);
			const { results } = await response.json();
			expect(results).toMatchObject([{ sent: true }]);
			return { id: results[0].invitationId as string, link: await mail.newLink(email, before) };
		};
		const leaveOrganization = async (email: string) => {
			const [user] = await query('SELECT id FROM "user" WHERE email = $1', [email]);
			expect((await admin.request.delete(`/api/organization/people/${user.id}`)).status()).toBe(204);
		};
		const cancel = async (id: string) => {
			expect((await admin.request.post(`/api/invitations/${id}/cancel`)).status()).toBe(200);
		};
		const steps = { page, shot, note, expect, query, accounts, ui, invite, leaveOrganization, cancel };
		await signUpFromMail(steps);
		await existingAccount(steps);
		await declineAndCancel(steps);
		await otherOrganization(steps);
		await linkStates(steps);
	} finally {
		await Promise.all([...seen].map(([email, before]) => mail.removeNew(email, before)));
		await admin.close();
	}
}
