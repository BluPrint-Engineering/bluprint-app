const BATCH_TOUCH = "O lote muda só as disciplinas que você tocar.";
const BATCH_HELP_START = "As outras disciplinas ficam como estão em cada local.";
const BATCH_RULE = "e não a lista do próprio andar ou torre.";

export default async function draftBatch({ page, shot: rawShot, expect, query, device }) {
	const phone = device === "phone";
	const shot = async (name) => {
		await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
		await rawShot(name);
	};
	const continueTo = async (...steps) => {
		if (phone) for (const step of steps) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	};
	const field = (name, at = 0) => page.getByRole("textbox", { name, exact: true }).nth(at);
	const addArea = async (label, name) => {
		await page.getByLabel(label).fill(name);
		await page.getByLabel(label).press("Enter");
	};
	const addRoom = async (at, room) => {
		await page.getByLabel("Novo cômodo").nth(at).fill(room);
		await page.getByLabel("Novo cômodo").nth(at).press("Enter");
	};
	const projectId = async (name) =>
		(await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = 'Construtora Horizonte'", [name]))[0].id;

	const batchDialog = () => page.getByRole("dialog", { name: "Disciplinas em lote" });
	const checkBatch = async (shotName) => {
		const batch = batchDialog();
		await expect(batch.getByText(BATCH_TOUCH, { exact: true })).toBeVisible();
		await expect(batch.getByText(BATCH_HELP_START)).toHaveCount(0);
		await expect(batch.getByText(BATCH_RULE)).toHaveCount(0);
		await shot(`${shotName}-open`);
		const help = batch.getByRole("button", { name: "Ajuda: Disciplinas em lote", exact: true });
		const target = await help.boundingBox();
		expect(target.width).toBeGreaterThanOrEqual(44);
		expect(target.height).toBeGreaterThanOrEqual(44);
		await help.click();
		await expect(batch.getByText(BATCH_HELP_START)).toBeVisible();
		await expect(batch.getByText(BATCH_RULE)).toBeVisible();
		await shot(`${shotName}-help-open`);
		await help.click();
		await expect(batch.getByText(BATCH_HELP_START)).toBeHidden();
	};

	const jequitiba = await projectId("Residencial Jequitibá");
	await page.goto(`/projects/${jequitiba}/structure/new`);
	await field("Primeiro andar").fill("1");
	await field("Último andar").fill("3");
	await field("Finais").fill("01, 02");
	const basementAdd = page.getByRole("button", { name: "Um subsolo a mais" });
	await basementAdd.click();
	await basementAdd.click();
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).check();
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await continueTo("Áreas comuns");
	await addArea("Área comum de cada torre", "Salão de festas");
	await page.getByRole("button", { name: "Torres de Salão de festas" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Torre A", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("button", { name: "Torres de Salão de festas" })).toContainText("Torre B");
	await continueTo("Tipologias");
	await addRoom(0, "Sala");
	await continueTo("Disciplinas");

	await page.getByRole("button", { name: "Ajustar disciplinas" }).click();
	await checkBatch("draft-disciplinas");
	await batchDialog().getByRole("button", { name: "Cancelar", exact: true }).click();
	await expect(batchDialog()).toBeHidden();

	await continueTo("Prévia");
	const preview = phone ? page.getByRole("main") : page.getByRole("complementary", { name: "Prévia" });
	await preview.getByRole("button", { name: "Marcar locais" }).click();
	await preview.getByRole("list", { name: "Fachada da Torre A" }).getByRole("button", { name: /^201,/ }).click();
	await preview.getByRole("button", { name: "Disciplinas", exact: true }).click();
	await checkBatch("draft-previa");
}
