export default async function contractors({ page, shot: capture, expect, query, accounts, device }) {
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
	const rowsOf = async (projectId) =>
		query(
			`SELECT c.name, c.deactivated_at, c.deactivated_by,
				coalesce(array_agg(d.name ORDER BY d.name) FILTER (WHERE d.name IS NOT NULL), '{}') AS disciplines
			FROM contractor c
			LEFT JOIN contractor_discipline cd ON cd.contractor_id = c.id
			LEFT JOIN discipline d ON d.id = cd.discipline_id
			WHERE c.project_id = $1 GROUP BY c.id ORDER BY c.name`,
			[projectId],
		);

	await page.goto("/projects?q=Jardins");
	await page.getByRole("link", { name: /Residencial Jardins/ }).click();
	await page.getByRole("link", { name: "Configuração da obra" }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/configuration$/);
	const projectId = new URL(page.url()).pathname.split("/")[2];
	const line = page.getByRole("region", { name: "Empresas da obra" });
	await expect(line.getByText("Nenhuma empresa cadastrada.")).toBeVisible();
	if (device === "desktop") {
		await expect(
			page.getByRole("navigation", { name: "Seções da configuração" }).getByRole("link", { name: "Empresas" }),
		).toBeVisible();
	}
	await line.scrollIntoViewIfNeeded();
	await shot("configuration-line", { screenOnly: true });

	await line.getByRole("link", { name: "Abrir empresas" }).click();
	await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/contractors$`));
	await expect(page.getByRole("heading", { level: 1, name: "Empresas da obra" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Configuração da obra" })).toBeVisible();
	await expect(page.getByText("Residencial Jardins", { exact: true })).toBeVisible();
	const ativas = page.getByRole("region", { name: "Ativas" });
	const desativadas = page.getByRole("region", { name: "Desativadas" });
	await expect(ativas.getByText("Nenhuma empresa ativa.")).toBeVisible();
	await expect(desativadas).toHaveCount(0);
	await shot("empty");

	const clearToasts = async () => {
		await page.reload();
		await expect(page.getByRole("region", { name: "Ativas" })).toBeVisible();
	};
	const form = (name) => page.getByRole("dialog", { name });
	const nameField = (name) => form(name).getByRole("textbox", { name: "Nome" });
	await page.getByRole("button", { name: "Nova empresa" }).click();
	await form("Nova empresa").getByRole("button", { name: "Salvar" }).click();
	await expect(form("Nova empresa").getByText("Escreva o nome da empresa.")).toBeVisible();
	await shot("name-empty");
	await nameField("Nova empresa").fill("Luz Forte Elétrica");
	await form("Nova empresa").getByRole("checkbox", { name: "Pintura" }).click();
	await shot("new-filled");
	await form("Nova empresa").getByRole("button", { name: "Salvar" }).click();
	await expect(page.getByText("Luz Forte Elétrica entrou na obra.")).toBeVisible();
	await expect(form("Nova empresa")).toHaveCount(0);
	const luzForte = ativas.getByRole("button", { name: /^Luz Forte Elétrica/ });
	await expect(luzForte).toContainText("Pintura");
	await expect(luzForte).toContainText("nenhum pendente");

	await page.getByRole("button", { name: "Nova empresa" }).click();
	await nameField("Nova empresa").fill("Wack Hidráulica");
	await form("Nova empresa").getByRole("button", { name: "Salvar" }).click();
	await expect(page.getByText("Wack Hidráulica entrou na obra.")).toBeVisible();
	await expect(ativas.getByRole("button", { name: /^Wack Hidráulica/ })).toContainText("Sem disciplina");

	await clearToasts();
	await page.getByRole("button", { name: "Nova empresa" }).click();
	await nameField("Nova empresa").fill("luz forte eletrica");
	await form("Nova empresa").getByRole("button", { name: "Salvar" }).click();
	await expect(form("Nova empresa").getByText("Luz Forte Elétrica já existe nesta obra.")).toBeVisible();
	await shot("name-repeated");
	await form("Nova empresa").getByRole("button", { name: "Cancelar" }).click();
	expect(await rowsOf(projectId)).toEqual([
		{ name: "Luz Forte Elétrica", deactivated_at: null, deactivated_by: null, disciplines: ["Pintura"] },
		{ name: "Wack Hidráulica", deactivated_at: null, deactivated_by: null, disciplines: [] },
	]);
	await shot("list");

	await clearToasts();
	await ativas.getByRole("button", { name: /^Wack Hidráulica/ }).click();
	await nameField("Editar empresa").fill("Wack Instalações");
	await form("Editar empresa").getByRole("button", { name: "Cancelar" }).click();
	await expect(ativas.getByRole("button", { name: /^Wack Hidráulica/ })).toBeVisible();
	await page.getByRole("button", { name: "Ações de Wack Hidráulica" }).click();
	await page.getByRole("menuitem", { name: "Editar" }).click();
	await expect(nameField("Editar empresa")).toHaveValue("Wack Hidráulica");
	await nameField("Editar empresa").fill("Wack Instalações");
	await form("Editar empresa").getByRole("checkbox", { name: "Piscina" }).click();
	await form("Editar empresa").getByRole("checkbox", { name: "Pintura" }).click();
	await shot("edit-filled");
	await form("Editar empresa").getByRole("button", { name: "Salvar" }).click();
	await expect(page.getByText("Empresa salva.")).toBeVisible();
	const wack = ativas.getByRole("button", { name: /^Wack Instalações/ });
	await expect(wack).toContainText("Pintura");
	await expect(wack).toContainText("Piscina");
	expect((await rowsOf(projectId))[1]).toMatchObject({ name: "Wack Instalações", disciplines: ["Pintura", "Piscina"] });

	const confirmation = page.getByRole("alertdialog", { name: "Desativar Luz Forte Elétrica?" });
	const openDeactivate = async () => {
		await page.getByRole("button", { name: "Ações de Luz Forte Elétrica" }).click();
		await page.getByRole("menuitem", { name: "Desativar" }).click();
		await expect(confirmation.getByText("Sai da lista de pin novo.")).toBeVisible();
	};
	await clearToasts();
	await openDeactivate();
	await expect(confirmation.getByText(/pendentes? continuam? com ela/)).toHaveCount(0);
	await shot("deactivate-confirmation");
	await confirmation.getByRole("button", { name: "Cancelar" }).click();
	await expect(confirmation).toHaveCount(0);
	await openDeactivate();
	await page.keyboard.press("Escape");
	await expect(confirmation).toHaveCount(0);
	await expect(luzForte).toBeVisible();
	expect((await rowsOf(projectId))[0].deactivated_at).toBeNull();
	await openDeactivate();
	await confirmation.getByRole("button", { name: "Desativar" }).click();
	await expect(page.getByText("Luz Forte Elétrica desativada.")).toBeVisible();
	await expect(desativadas.getByRole("button", { name: /^Luz Forte Elétrica/ })).toBeVisible();
	await expect(ativas.getByRole("button", { name: /^Luz Forte Elétrica/ })).toHaveCount(0);
	const deactivated = (await rowsOf(projectId))[0];
	expect(deactivated.deactivated_at).not.toBeNull();
	expect(deactivated.deactivated_by).toBe(session.user.id);
	await shot("deactivated");

	const help = page.getByRole("button", { name: "Ajuda: Desativadas" });
	await help.click();
	await expect(desativadas.getByText("Não aparecem na lista de pin novo.")).toBeVisible();
	await expect(desativadas.getByText("Os pins delas continuam com elas.")).toBeVisible();
	await shot("deactivated-help");
	await help.click();
	await expect(desativadas.getByText("Não aparecem na lista de pin novo.")).toBeHidden();

	await page.getByRole("button", { name: "Ações de Luz Forte Elétrica" }).click();
	await page.getByRole("menuitem", { name: "Reativar" }).click();
	await expect(page.getByText("Luz Forte Elétrica voltou para a lista de pin novo.")).toBeVisible();
	await expect(ativas.getByRole("button", { name: /^Luz Forte Elétrica/ })).toBeVisible();
	await expect(page.getByRole("alertdialog")).toHaveCount(0);
	await expect(desativadas).toHaveCount(0);
	expect((await rowsOf(projectId))[0]).toMatchObject({ deactivated_at: null, deactivated_by: null });
	await shot("reactivated");

	await page.getByRole("link", { name: "Configuração da obra" }).click();
	await expect(line.getByText("2 ativas")).toBeVisible();
	await line.scrollIntoViewIfNeeded();
	await shot("configuration-line-after", { screenOnly: true });

	if (role === "assistant") return;
	await page.goto("/projects?status=delivered&q=Vila Nova");
	await page.getByRole("link", { name: /Residencial Vila Nova/ }).click();
	await page.getByRole("link", { name: "Configuração da obra" }).click();
	await expect(page.getByRole("region", { name: "Empresas da obra" }).getByText("Só leitura.")).toBeVisible();
	await page.getByRole("region", { name: "Empresas da obra" }).getByRole("link", { name: "Abrir empresas" }).click();
	await expect(page.getByText("A obra foi entregue: as empresas não podem mais ser alteradas.")).toBeVisible();
	await expect(page.getByRole("button", { name: "Nova empresa" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: /^Ações de / })).toHaveCount(0);
	await shot("delivered");
}
