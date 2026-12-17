const ADD = "Adicionar pessoas";
const ADDITIONS = "**/api/organization/team-additions";
const PEOPLE_SEARCH = "/api/organization/team-additions/people";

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

function screen({ page, expect, query, accounts, shot: capture }) {
	const form = page.getByRole("dialog", { name: ADD });
	const people = form.getByRole("combobox", { name: "Pessoas" });
	const onProject = page.getByRole("region", { name: "Na obra" });
	return {
		page,
		expect,
		accounts,
		form,
		people,
		onProject,
		rows: onProject.getByRole("listitem"),
		addButton: page.getByRole("button", { name: ADD, exact: true }),
		option: (name) => form.getByRole("option", { name: new RegExp(`^${name}`) }),
		note: (text) => form.getByRole("status").filter({ hasText: text }),
		box: (name) => form.getByRole("checkbox", { name, exact: true }),
		chosen: form.getByRole("list", { name: "Pessoas escolhidas" }).getByRole("listitem"),
		shot: async (name, options = { screenOnly: true }) => {
			await settled(page);
			await capture(name, options);
		},
		projectId: async (name) =>
			(
				await query(
					`SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id
					WHERE o.name = 'Construtora Horizonte' AND p.name = $1`,
					[name],
				)
			)[0].id,
		membersOf: (projectId) =>
			query(
				`SELECT u.name, pm.role FROM project_member pm JOIN "user" u ON u.id = pm.user_id
				WHERE pm.project_id = $1 ORDER BY u.name`,
				[projectId],
			),
	};
}

async function openTeam(s, projectId) {
	await s.page.goto(`/projects/${projectId}/team`);
	await s.expect(s.onProject).toBeVisible();
}

async function openForm(s) {
	await s.addButton.click();
	await s.expect(s.form).toBeVisible();
	await s.expect(s.people).toBeFocused();
}

async function choose(s, term, name) {
	await s.people.fill(term);
	await s.option(name).click();
	await s.expect(s.people).toHaveValue("");
}

async function searchStates(s) {
	const searches = [];
	s.page.on("request", (request) => {
		const url = new URL(request.url());
		if (url.pathname === PEOPLE_SEARCH) searches.push(url.searchParams.get("q"));
	});
	await s.people.fill("f");
	// absence has no event to wait on: this outlasts the field's 200 ms debounce
	await s.page.waitForTimeout(600);
	s.expect(searches).toEqual([]);
	await s.expect(s.form.getByRole("listbox")).toHaveCount(0);
	await s.people.fill("fáb");
	await s.expect(s.option("Fábio Lima")).toContainText("Assistente");
	s.expect(searches).toEqual(["fáb"]);
	await s.shot("a2-results");

	await s.people.fill("eli");
	const elisa = s.option("Elisa Rocha");
	await s.expect(elisa).toHaveAttribute("aria-disabled", "true");
	await s.expect(elisa).toContainText("Já na obra");
	await elisa.click({ force: true });
	await s.expect(s.chosen).toHaveCount(0);
	await s.shot("a3-already-on-project");

	await s.people.fill("bru");
	await s.expect(s.option("Bruno Costa")).toHaveAttribute("aria-disabled", "true");
	await s.expect(s.option("Bruno Costa")).toContainText("Admin");
	await s.shot("admin-dimmed");

	await s.people.fill("zz");
	await s.expect(s.note("Ninguém com esse nome")).toContainText("A busca só mostra quem é da construtora.");
	await s.expect(s.form.getByRole("listbox")).toHaveCount(0);
	await s.shot("a5-nobody");
}

async function chooseAndSwitch(s) {
	await choose(s, "fáb", "Fábio Lima");
	await choose(s, "gab", "Gabriela Souza");
	await s.expect(s.chosen).toHaveText([/Fábio Lima\s*Assistente/, /Gabriela Souza\s*Assistente/]);
	await s.expect(s.form.getByRole("button", { name: "Adicionar 2 pessoas" })).toBeEnabled();
	await s.shot("a7-chosen");

	await s.form.getByRole("button", { name: "Papel de Gabriela Souza: Assistente" }).click();
	const roles = s.form.getByRole("radiogroup", { name: "Papel de Gabriela Souza" });
	await s.expect(roles.getByRole("radio", { name: "Assistente" })).toBeChecked();
	await s.shot("a8-role-open");
	await roles.getByRole("radio", { name: "Gerente" }).click();
	await s.expect(roles).toHaveCount(0);
	await s.expect(s.form.getByRole("button", { name: "Papel de Gabriela Souza: Gerente" })).toBeVisible();
}

async function noProject(s, jardins) {
	await s.box("Residencial Jardins").click();
	await s.form.getByRole("button", { name: "Adicionar 2 pessoas" }).click();
	const missing = s.form.getByRole("alert").filter({ hasText: "Marque ao menos uma obra." });
	await s.expect(missing).toBeVisible();
	await missing.scrollIntoViewIfNeeded();
	await s.form.getByRole("button", { name: "Adicionar 2 pessoas" }).scrollIntoViewIfNeeded();
	await s.shot("a11-no-project");
	s.expect((await s.membersOf(jardins)).map(({ name }) => name)).not.toContain("Fábio Lima");

	await s.people.fill("eli");
	await s.expect(s.option("Elisa Rocha")).toContainText("Assistente");
	await s.expect(s.option("Elisa Rocha")).not.toHaveAttribute("aria-disabled", "true");
	await s.people.fill("");
}

async function pendingFailedAndAdded(s, jardins, galpao) {
	let held;
	let release;
	const holding = new Promise((resolve) => {
		release = resolve;
	});
	await s.page.route(ADDITIONS, async (route) => {
		if (route.request().method() !== "POST") return route.fallback();
		held = route;
		release();
	});
	await s.box("Residencial Jardins").click();
	await s.box("Galpão Logístico Sul").click();
	await s.expect(s.form.getByRole("alert")).toHaveCount(0);
	await s.form.getByRole("button", { name: "Adicionar 2 pessoas" }).click();
	await holding;
	await s.expect(s.form.getByRole("button", { name: "Adicionando…" })).toBeDisabled();
	await s.expect(s.form.getByRole("button", { name: "Cancelar" })).toBeDisabled();
	await s.expect(s.people).toHaveAttribute("readonly");
	await s.shot("a12-adding");

	await held.abort("failed");
	const failed = s.form.getByRole("alert");
	await s.expect(failed).toContainText("Não foi possível adicionar");
	await s.expect(failed).toContainText("Confira sua conexão e tente de novo.");
	await s.expect(s.chosen).toHaveCount(2);
	await s.expect(s.box("Galpão Logístico Sul")).toBeChecked();
	await failed.scrollIntoViewIfNeeded();
	await s.form.getByRole("button", { name: "Tentar de novo" }).scrollIntoViewIfNeeded();
	await s.shot("a13-failed");
	await s.page.unroute(ADDITIONS);

	await s.form.getByRole("button", { name: "Tentar de novo" }).click();
	await s.expect(s.page.getByText("2 pessoas adicionadas")).toBeVisible();
	await s.expect(s.form).toBeHidden();
	await s.expect(s.rows.filter({ hasText: "Fábio Lima" })).toContainText("Assistente");
	await s.expect(s.rows.filter({ hasText: "Gabriela Souza" })).toContainText("Gerente");
	await s.expect(s.addButton).toBeFocused();
	await s.shot("a14-added");
	for (const projectId of [jardins, galpao]) {
		s.expect(await s.membersOf(projectId)).toEqual(
			s.expect.arrayContaining([
				{ name: "Fábio Lima", role: "assistant" },
				{ name: "Gabriela Souza", role: "manager" },
			]),
		);
	}
	await openTeam(s, galpao);
	await s.expect(s.rows.filter({ hasText: "Fábio Lima" })).toContainText("Assistente");
	await s.expect(s.rows.filter({ hasText: "Gabriela Souza" })).toContainText("Gerente");
	await s.shot("a14-second-project", {});
}

async function restoredAfterSignIn(s, jardins) {
	await openTeam(s, jardins);
	await openForm(s);
	await choose(s, "hei", "Heitor Barros");
	await s.box("Edifício Aurora").click();
	await s.page.context().clearCookies();
	await s.form.getByRole("button", { name: "Adicionar 1 pessoa" }).click();
	await s.expect(s.page).toHaveURL(/\/login\?redirect=/);
	await s.page.getByLabel("E-mail").fill(s.accounts.ADMIN_EMAIL);
	await s.page.getByLabel("Senha", { exact: true }).fill(s.accounts.SEED_PASSWORD);
	await s.page.getByRole("button", { name: "Entrar" }).click();

	await s.expect(s.chosen).toHaveText([/Heitor Barros\s*Assistente/]);
	await s.expect(s.box("Residencial Jardins")).toBeChecked();
	await s.expect(s.box("Edifício Aurora")).toBeChecked();
	await s.shot("restored-after-sign-in");
	await s.form.getByRole("button", { name: "Cancelar" }).click();
	await s.expect(s.addButton).toBeFocused();
	await s.page.reload();
	await s.expect(s.onProject).toBeVisible();
	await s.expect(s.form).toHaveCount(0);
	s.expect((await s.membersOf(jardins)).map(({ name }) => name)).not.toContain("Heitor Barros");
}

async function admin(s) {
	const jardins = await s.projectId("Residencial Jardins");
	const galpao = await s.projectId("Galpão Logístico Sul");
	await openTeam(s, jardins);
	await s.shot("equipe-button");
	await openForm(s);
	const boxes = s.form.getByRole("list", { name: "Obras" }).getByRole("checkbox");
	await s.expect(boxes).toHaveCount(14);
	await s.expect(boxes.first()).toHaveAccessibleName("Residencial Jardins");
	await s.expect(boxes.first()).toBeChecked();
	await s.expect(s.form.getByRole("button", { name: ADD, exact: true })).toBeDisabled();
	await s.shot("a1-open");

	await searchStates(s);
	await chooseAndSwitch(s);
	await noProject(s, jardins);
	await pendingFailedAndAdded(s, jardins, galpao);
	await restoredAfterSignIn(s, jardins);

	await openTeam(s, await s.projectId("Residencial Vila Nova"));
	await s.expect(s.rows.first()).toBeVisible();
	await s.expect(s.addButton).toHaveCount(0);
	await s.shot("delivered-no-button", {});
}

async function manager(s) {
	const jardins = await s.projectId("Residencial Jardins");
	await openTeam(s, jardins);
	await openForm(s);
	const boxes = s.form.getByRole("list", { name: "Obras" }).getByRole("checkbox");
	await s.expect(boxes).toHaveCount(2);
	await s.expect(boxes.first()).toHaveAccessibleName("Residencial Jardins");
	await s.expect(boxes.first()).toBeChecked();
	await s.expect(s.box("Edifício Aurora")).not.toBeChecked();
	await s.shot("manager-a1-open");

	await s.people.fill("die");
	await s.expect(s.option("Diego Almeida")).toContainText("Já na obra");
	await s.people.fill("mar");
	await s.expect(s.option("Marina Teixeira")).toContainText("Admin");
	await choose(s, "fáb", "Fábio Lima");
	await choose(s, "gab", "Gabriela Souza");
	await s.expect(s.chosen).toHaveText([/Fábio Lima\s*Assistente/, /Gabriela Souza\s*Assistente/]);
	await s.expect(s.form.getByRole("button", { name: /^Papel de / })).toHaveCount(0);
	await s.shot("manager-fixed-role");

	await s.form.getByRole("button", { name: "Adicionar 2 pessoas" }).click();
	await s.expect(s.page.getByText("2 pessoas adicionadas")).toBeVisible();
	await s.expect(s.form).toBeHidden();
	await s.shot("manager-added");
	s.expect(await s.membersOf(jardins)).toEqual(
		s.expect.arrayContaining([
			{ name: "Fábio Lima", role: "assistant" },
			{ name: "Gabriela Souza", role: "assistant" },
		]),
	);
}

export default async function addPeople(input) {
	const s = screen(input);
	const session = await (await input.page.request.get("/api/auth/get-session")).json();
	if (session.user.email === input.accounts.ADMIN_EMAIL) return admin(s);
	if (session.user.email === input.accounts.MANAGER_EMAIL) return manager(s);

	await openTeam(s, await s.projectId("Residencial Jardins"));
	await s.expect(s.rows.first()).toBeVisible();
	await s.expect(s.addButton).toHaveCount(0);
	await s.shot("assistant-no-button");
}
