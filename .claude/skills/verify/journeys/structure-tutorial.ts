export default async function structureTutorial({ page, shot, expect, query, device }) {
	const phone = device === "phone";
	const size = phone ? 3 : 4;
	const project = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE o.name = 'Construtora Horizonte' AND NOT EXISTS (SELECT 1 FROM location l WHERE l.project_id = p.id) LIMIT 1"))[0]?.id;
	if (!project) throw new Error("no empty obra in the seed");
	await page.goto(`/projects/${project}/structure/new`);
	await page.evaluate(() => document.fonts.ready);
	for (let stop = 1; stop <= size; stop++) {
		const balloon = page.getByRole("dialog", { name: `Tutorial · ${stop} de ${size}` });
		await expect(balloon).toBeVisible();
		await expect(page.getByRole("button", { name: stop === size ? "Entendi" : "Próximo" })).toBeFocused();
		await page.waitForTimeout(500);
		await shot(`stop-${stop}`, { screenOnly: true });
		if (stop < size) await page.getByRole("button", { name: "Próximo" }).click();
	}
	await page.getByRole("button", { name: "Entendi" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect.poll(async () => (await query("SELECT chapter FROM tutorial_seen")).map((row) => row.chapter)).toEqual(["structure.towers"]);
	await shot("after-entendi", { screenOnly: true });
	await page.getByRole("button", { name: "Tutorial", exact: true }).click();
	await page.getByRole("button", { name: "Pular" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect.poll(async () => (await query("SELECT count(*)::int AS n FROM tutorial_seen"))[0].n).toBe(5);
	await shot("after-pular", { screenOnly: true });
	await page.getByRole("link", { name: /^Galpão/ }).first().evaluate((link) => {
		if (link.lastChild) link.lastChild.textContent = "Condomínio Residencial ".repeat(5).trim();
	});
	await page.evaluate(() => window.scrollTo(0, 0));
	await shot("long-name-header", { screenOnly: true });
}
