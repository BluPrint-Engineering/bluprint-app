const SAVE_FAILED = "Não foi possível salvar. Confira sua conexão e tente de novo.";
const ALONE_EMAIL = "karina@alfa.test";

async function settled(page) {
	await page.evaluate(() =>
		Promise.all(
			document
				.getAnimations()
				.filter((animation) => animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
				.map((animation) => animation.finished.catch(() => undefined)),
		),
	);
}

async function invite({ page, shot, expect, query }, opener) {
	const form = page.getByRole("dialog", { name: "Adicionar pessoas" });
	const invites = page.getByRole("region", { name: "Convites" });
	const email = `visita-${crypto.randomUUID().slice(0, 8)}@obra.test`;
	const row = invites.getByRole("listitem").filter({ hasText: email });
	const status = async () => (await query("SELECT status FROM invitation WHERE email = $1", [email]))[0]?.status;
	await opener.click();
	await expect(form.getByRole("checkbox", { checked: true })).toHaveCount(0);
	await form.getByRole("combobox", { name: "Pessoas" }).fill(email);
	await form.getByRole("option", { name: `Convidar ${email}` }).click();
	await form.getByRole("button", { name: "Adicionar 1 pessoa" }).click();
	await expect(row).toContainText("Vence em 7 dias");
	await expect(page.getByText("Só você por aqui")).toHaveCount(0);
	expect(await status()).toBe("pending");
	expect((await query("SELECT 1 FROM invitation_project p JOIN invitation i ON i.id = p.invitation_id WHERE i.email = $1", [email])).length).toBe(0);
	await shot("invitation");
	await page.getByRole("textbox", { name: "Buscar por nome ou e-mail" }).fill(email.toUpperCase());
	await expect(row).toBeVisible();
	await page.getByRole("button", { name: "Limpar busca" }).click();
	await row.getByRole("button", { name: `Ações do convite de ${email}` }).click();
	await expect(page.getByRole("menuitem", { name: "Reenviar" })).toBeVisible();
	await page.getByRole("menuitem", { name: "Cancelar convite" }).click();
	await expect(page.getByText("Convite cancelado")).toBeVisible();
	await expect(row).toHaveCount(0);
	expect(await status()).toBe("cancelled");
	await shot("invitation-cancelled", { screenOnly: true });
	await page.getByRole("button", { name: "Desfazer" }).click();
	await expect(row).toBeVisible();
	await expect.poll(status).toBe("pending");
}

async function alone(args) {
	const { page, shot, expect, accounts } = args;
	await page.goto("/login");
	await page.getByLabel("E-mail").fill(ALONE_EMAIL);
	await page.getByLabel("Senha", { exact: true }).fill(accounts.SEED_PASSWORD);
	await page.getByRole("button", { name: "Entrar" }).click();
	await expect(page).toHaveURL(/\/projects$/);
	await page.getByRole("link", { name: "Pessoas" }).click();
	await expect(page.getByText("Só você por aqui")).toBeVisible();
	await expect(page.getByText("Adicione quem trabalha nas obras.")).toBeVisible();
	const opener = page.getByRole("status").filter({ hasText: "Só você por aqui" }).getByRole("button", { name: "Adicionar pessoas" });
	await expect(opener).toBeVisible();
	await shot("alone");
	await invite(args, opener);
}

async function notAdmin({ page, shot, expect }) {
	await page.goto("/projects");
	await expect(page.getByRole("heading", { level: 1, name: "Obras" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Pessoas" })).toHaveCount(0);
	await shot("no-people-button");
	await page.goto("/people");
	await expect(page).toHaveURL(/\/projects$/);
	await expect(page.getByRole("heading", { name: "Pessoas" })).toHaveCount(0);
	expect((await page.request.get("/api/organization/people")).status()).toBe(403);
}

export default async function people(input) {
	const shot = async (name, options) => {
		await settled(input.page);
		await input.shot(name, options);
	};
	const args = { ...input, shot };
	const { page, note, expect, query, accounts } = args;
	const session = await (await page.request.get("/api/auth/get-session")).json();
	if (!session) return alone(args);
	if (session.user.email !== accounts.ADMIN_EMAIL) return notAdmin(args);

	const idOf = async (email) => (await query('SELECT id FROM "user" WHERE email = $1', [email]))[0].id;
	const memberRole = async (id) => (await query("SELECT role FROM member WHERE user_id = $1", [id]))[0]?.role;
	const teamRoles = async (id) =>
		Object.fromEntries(
			(await query("SELECT p.name, pm.role FROM project_member pm JOIN project p ON p.id = pm.project_id WHERE pm.user_id = $1", [id])).map(
				(row) => [row.name, row.role],
			),
		);
	const list = page.getByRole("region", { name: "Na construtora" });
	const search = page.getByRole("textbox", { name: "Buscar por nome ou e-mail" });
	const projectRow = (name) => page.getByRole("region", { name: "Obras" }).getByRole("listitem").filter({ hasText: name });
	const defaultRole = page.getByRole("radiogroup", { name: "Papel padrão" });
	const carla = await idOf("carla@horizonte.test");
	const gabriela = await idOf("gabriela@horizonte.test");

	await page.goto("/projects");
	await expect(page.getByRole("link", { name: "Pessoas" })).toHaveAttribute("href", "/people");
	await shot("projects-title-row", { screenOnly: true });
	await page.getByRole("link", { name: "Pessoas" }).click();
	await expect(page).toHaveURL(/\/people$/);
	await expect(list.getByRole("listitem")).toHaveCount(10);
	await expect(list.getByRole("listitem").filter({ hasText: "Você" })).toContainText("Ana Ribeiro");
	await expect(list.getByRole("listitem").filter({ hasText: "Ana Ribeiro" }).getByRole("link")).toHaveCount(0);
	await expect(list.getByRole("link", { name: /Gabriela Souza/ })).toContainText("Assistente · sem obra");
	await expect(list.getByRole("link", { name: /Bruno Costa/ })).toContainText("Todas as obras");
	await shot("list");

	await search.fill("FABIO");
	await expect(list.getByRole("listitem")).toHaveCount(1);
	await expect(list).toContainText("Fábio Lima");
	await shot("search");
	await search.fill("Fernanda");
	await expect(list.getByText("Ninguém com esse nome.")).toBeVisible();
	await page.getByRole("button", { name: "Limpar busca" }).click();
	await expect(list.getByRole("listitem")).toHaveCount(10);
	await invite(args, page.getByRole("button", { name: "Adicionar pessoas", exact: true }));

	await list.getByRole("link", { name: /Gabriela Souza/ }).click();
	await page.getByRole("button", { name: "Pôr em outra obra" }).click();
	const addition = page.getByRole("dialog", { name: "Adicionar pessoas" });
	await expect(addition.getByRole("list", { name: "Pessoas escolhidas" })).toHaveText([/Gabriela Souza\s*Assistente/]);
	await expect(addition.getByRole("checkbox", { checked: true })).toHaveCount(0);
	await shot("person-addition");
	await addition.getByRole("checkbox", { name: "Residencial Jardins", exact: true }).check();
	await addition.getByRole("button", { name: "Adicionar 1 pessoa" }).click();
	await expect(projectRow("Residencial Jardins")).toContainText("Assistente");
	expect((await teamRoles(gabriela))["Residencial Jardins"]).toBe("assistant");
	await page.getByRole("link", { name: "Pessoas" }).click();

	await page.goto(`/people/${await idOf(accounts.ADMIN_EMAIL)}`);
	await expect(page).toHaveURL(/\/people$/);
	note("the viewer's own address went back to /people");

	await list.getByRole("link", { name: /Carla Mendes/ }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Carla Mendes" })).toBeVisible();
	await expect(defaultRole.getByRole("radio", { name: "Gerente" })).toBeChecked();
	await expect(projectRow("Residencial Vila Nova")).toContainText("Gerente · Entregue");
	await expect(projectRow("Residencial Vila Nova").getByRole("button")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Ações de Carla Mendes em Residencial Jardins" })).toBeVisible();
	await shot("person");

	await page.route("**/api/organization/people/*", (route) =>
		route.request().method() === "PATCH" ? route.abort("internetdisconnected") : route.fallback(),
	);
	await defaultRole.getByRole("radio", { name: "Assistente" }).click();
	await expect(page.getByText(SAVE_FAILED)).toBeVisible();
	await expect(defaultRole.getByRole("radio", { name: "Gerente" })).toBeChecked();
	await shot("default-role-failed");
	await page.unroute("**/api/organization/people/*");

	await defaultRole.getByRole("radio", { name: "Assistente" }).click();
	await expect(page.getByText("Papel padrão de Carla: Assistente")).toBeVisible();
	await expect(defaultRole.getByRole("radio", { name: "Assistente" })).toBeChecked();
	expect(await memberRole(carla)).toBe("assistant");
	await shot("default-role");

	await page.getByRole("button", { name: "Ações de Carla Mendes em Residencial Jardins" }).click();
	await shot("project-menu", { screenOnly: true });
	await page.getByRole("menuitemradio", { name: "Assistente" }).click();
	await expect(page.getByText("Carla agora é Assistente em Residencial Jardins")).toBeVisible();
	await expect(projectRow("Residencial Jardins")).toContainText("Assistente");
	expect((await teamRoles(carla))["Residencial Jardins"]).toBe("assistant");

	await page.getByRole("button", { name: "Ações de Carla Mendes em Edifício Aurora" }).click();
	await page.getByRole("menuitem", { name: "Remover da obra" }).click();
	await expect(page.getByText("Carla Mendes saiu de Edifício Aurora")).toBeVisible();
	await expect(projectRow("Edifício Aurora")).toHaveCount(0);
	expect((await teamRoles(carla))["Edifício Aurora"]).toBeUndefined();
	await shot("removed-from-project");
	await page.getByRole("button", { name: "Desfazer" }).click();
	await expect(projectRow("Edifício Aurora")).toContainText("Gerente");
	await expect.poll(async () => (await teamRoles(carla))["Edifício Aurora"]).toBe("manager");
	await shot("undone");

	await page.getByRole("button", { name: "Tornar admin" }).click();
	const promotion = page.getByRole("alertdialog", { name: "Tornar Carla Mendes admin?" });
	await expect(promotion).toContainText("Vê e muda todas as obras");
	await expect(promotion).toContainText("Adiciona e remove pessoas");
	await expect(promotion).toContainText("Cria obras");
	await shot("make-admin-dialog", { screenOnly: true });
	await promotion.getByRole("button", { name: "Tornar admin" }).click();
	await expect(page.getByText("Carla Mendes agora é admin")).toBeVisible();
	await expect(page.getByRole("button", { name: "Tornar admin" })).toHaveCount(0);
	await expect(defaultRole).toHaveCount(0);
	expect(await memberRole(carla)).toBe("admin");
	expect(await teamRoles(carla)).toEqual({});
	await shot("now-admin");

	await page.getByRole("link", { name: "Pessoas" }).click();
	await list.getByRole("link", { name: /Gabriela Souza/ }).click();
	await page.getByRole("button", { name: "Remover da construtora" }).click();
	const removal = page.getByRole("alertdialog", { name: "Remover Gabriela Souza da construtora?" });
	await expect(removal).toContainText("Sai de 1 obra");
	await expect(removal).toContainText("Perde o acesso ao BluPrint");
	await expect(removal).toContainText("O que fez continua no histórico");
	await shot("remove-dialog", { screenOnly: true });
	await removal.getByRole("button", { name: "Remover" }).click();
	await expect(page.getByText("Gabriela Souza saiu da construtora")).toBeVisible();
	await expect(page).toHaveURL(/\/people$/);
	await expect(list.getByRole("listitem")).toHaveCount(9);
	await expect(list.getByText("Gabriela Souza")).toHaveCount(0);
	expect(await memberRole(gabriela)).toBeUndefined();
	await shot("removed");

	await page.goto(`/people/${gabriela}`);
	await expect(page.getByText("Esta pessoa não está mais na construtora.")).toBeVisible();
	await expect(page).toHaveURL(/\/people$/);
	await shot("gone");

	await list.getByRole("link", { name: /Bruno Costa/ }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Bruno Costa" })).toBeVisible();
	await expect(page.getByRole("region", { name: "Obras" })).toContainText("Todas as obras");
	await expect(defaultRole).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Tornar admin" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Remover da construtora" })).toBeVisible();
	await shot("other-admin");
}
