export default async function team({ page, shot: capture, expect, query, accounts }) {
	const shot = async (name, options) => {
		await page.evaluate(() =>
			Promise.all(
				document
					.getAnimations()
					.filter((animation) => animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
					.map((animation) => animation.finished.catch(() => undefined)),
			),
		);
		await capture(name, options);
	};
	const session = await (await page.request.get("/api/auth/get-session")).json();
	const role =
		session.user.email === accounts.ADMIN_EMAIL
			? "admin"
			: session.user.email === accounts.MANAGER_EMAIL
				? "manager"
				: "assistant";
	const membersOf = async (projectId) =>
		query(
			`SELECT u.name, pm.role FROM project_member pm JOIN "user" u ON u.id = pm.user_id
			WHERE pm.project_id = $1 ORDER BY u.name`,
			[projectId],
		);
	const onProject = page.getByRole("region", { name: "Na obra" });
	const rows = onProject.getByRole("listitem");
	const row = (name) => rows.filter({ hasText: name });
	const menus = page.getByRole("button", { name: /^Ações de / });
	const searchBox = page.getByRole("textbox", { name: "Buscar por nome" });
	const clearToasts = async () => {
		await page.reload();
		await expect(onProject).toBeVisible();
	};

	await page.goto("/projects?q=Jardins");
	await page.getByRole("link", { name: /Residencial Jardins/ }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
	const projectId = new URL(page.url()).pathname.split("/")[2];
	const faces = page.getByRole("link", { name: "Equipe: 7 pessoas" });
	await expect(faces).toHaveText("CMDAER+4Equipe");
	await shot("home-faces", { screenOnly: true });

	await faces.click();
	await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/team$`));
	await expect(page.getByRole("heading", { level: 1, name: "Equipe" })).toBeVisible();
	await expect(page.getByText("Residencial Jardins", { exact: true })).toBeVisible();
	await expect(page.getByRole("link", { name: "Início da obra" })).toBeVisible();
	const you = { admin: "Ana Ribeiro", manager: "Carla Mendes", assistant: "Elisa Rocha" }[role];
	const youLine = role === "admin" ? "Admin · todas as obras" : role === "manager" ? "Gerente" : "Assistente";
	await expect(rows).toHaveText([
		/Carla Mendes.*Gerente/,
		/Diego Almeida.*Assistente/,
		/Elisa Rocha.*Assistente/,
		/Helena Martins.*Assistente/,
		/Ana Ribeiro.*Admin · todas as obras/,
		/Bruno Costa.*Admin · todas as obras/,
		/Marina Teixeira.*Admin · todas as obras/,
	]);
	await expect(row(you)).toContainText(new RegExp(`${you}Você${youLine}`));
	await expect(page.getByRole("radio", { name: "Todos, 7" })).toBeChecked();
	await expect(page.getByRole("radio", { name: "Gerente, 1" })).toBeVisible();
	await expect(page.getByRole("radio", { name: "Assistente, 3" })).toBeVisible();
	await shot("list");

	if (role === "assistant") {
		await expect(menus).toHaveCount(0);
		return;
	}

	await searchBox.fill("mar");
	await expect(rows).toHaveText([/Helena Martins/, /Marina Teixeira/]);
	await expect(page.getByRole("radio", { name: "Todos, 7" })).toBeVisible();
	await shot("search-mar");
	await searchBox.fill("MÁRINA");
	await expect(rows).toHaveText([/Marina Teixeira/]);
	await searchBox.fill("zé");
	await expect(onProject.getByText("Ninguém com esse nome.")).toBeVisible();
	await shot("search-empty");
	await page.getByRole("button", { name: "Limpar busca" }).click();
	await page.getByRole("radio", { name: "Gerente, 1" }).click();
	await expect(rows).toHaveText([/Carla Mendes/]);
	await shot("filter-manager");
	await page.getByRole("radio", { name: "Todos, 7" }).click();
	await expect(rows).toHaveCount(7);

	for (const admin of ["Ana Ribeiro", "Bruno Costa", "Marina Teixeira"]) {
		await expect(page.getByRole("button", { name: `Ações de ${admin}` })).toHaveCount(0);
	}

	if (role === "manager") {
		await expect(menus).toHaveCount(3);
		await expect(page.getByRole("button", { name: "Ações de Carla Mendes" })).toHaveCount(0);
		await page.getByRole("button", { name: "Ações de Helena Martins" }).click();
		await expect(page.getByRole("menuitemradio")).toHaveCount(0);
		await expect(page.getByRole("menuitem")).toHaveText(["Remover da obra"]);
		await shot("manager-menu", { screenOnly: true });
		await page.getByRole("menuitem", { name: "Remover da obra" }).click();
		await expect(page.getByText("Helena saiu da obra")).toBeVisible();
		await expect(row("Helena Martins")).toHaveCount(0);
		expect((await membersOf(projectId)).map(({ name }) => name)).not.toContain("Helena Martins");
		await shot("manager-removed", { screenOnly: true });
		await page.getByRole("button", { name: "Desfazer" }).click();
		await expect(row("Helena Martins")).toContainText("Assistente");
		await expect.poll(() => membersOf(projectId)).toContainEqual({ name: "Helena Martins", role: "assistant" });
	} else {
		await expect(menus).toHaveCount(4);
		await page.getByRole("button", { name: "Ações de Elisa Rocha" }).click();
		await expect(page.getByRole("menuitemradio", { name: "Assistente" })).toBeChecked();
		await expect(page.getByRole("menuitemradio", { name: "Gerente" })).not.toBeChecked();
		await expect(page.getByRole("menuitem", { name: "Remover da obra" })).toBeVisible();
		await shot("admin-menu", { screenOnly: true });
		await page.getByRole("menuitemradio", { name: "Gerente" }).click();
		await expect(page.getByText("Elisa agora é Gerente nesta obra")).toBeVisible();
		await expect(row("Elisa Rocha")).toContainText("Gerente");
		await shot("role-changed", { screenOnly: true });
		expect(await membersOf(projectId)).toContainEqual({ name: "Elisa Rocha", role: "manager" });
		await clearToasts();
		await expect(row("Elisa Rocha")).toContainText("Gerente");
		await expect(page.getByRole("radio", { name: "Gerente, 2" })).toBeVisible();

		await page.getByRole("button", { name: "Ações de Diego Almeida" }).click();
		await page.getByRole("menuitem", { name: "Remover da obra" }).click();
		await expect(page.getByText("Diego saiu da obra")).toBeVisible();
		await expect(row("Diego Almeida")).toHaveCount(0);
		await expect(page.getByRole("radio", { name: "Todos, 6" })).toBeVisible();
		expect((await membersOf(projectId)).map(({ name }) => name)).not.toContain("Diego Almeida");
		await shot("removed", { screenOnly: true });
		await page.getByRole("button", { name: "Desfazer" }).click();
		await expect(row("Diego Almeida")).toContainText("Assistente");
		await expect.poll(() => membersOf(projectId)).toContainEqual({ name: "Diego Almeida", role: "assistant" });
		await shot("undone", { screenOnly: true });
	}

	await clearToasts();
	const delivered = await page.request.post(`/api/projects/${projectId}/delivery`);
	expect(delivered.ok()).toBe(true);
	await page.getByRole("button", { name: "Ações de Helena Martins" }).click();
	await page.getByRole("menuitem", { name: "Remover da obra" }).click();
	await expect(page.getByText("Esta obra já foi entregue.")).toBeVisible();
	await expect(row("Helena Martins")).toContainText("Assistente");
	await expect(menus).toHaveCount(0);
	expect((await membersOf(projectId)).map(({ name }) => name)).toContain("Helena Martins");
	await shot("delivered-refusal", { screenOnly: true });

	await page.goto("/projects?status=delivered&q=Vila Nova");
	await page.getByRole("link", { name: /Residencial Vila Nova/ }).click();
	await page.getByRole("link", { name: /^Equipe: / }).click();
	await expect(rows).toHaveText([
		/Carla Mendes.*Gerente/,
		/Heitor Barros.*Assistente/,
		/Ana Ribeiro.*Admin/,
		/Bruno Costa.*Admin/,
		/Marina Teixeira.*Admin/,
	]);
	await expect(menus).toHaveCount(0);
	await shot("delivered-readonly");
}
