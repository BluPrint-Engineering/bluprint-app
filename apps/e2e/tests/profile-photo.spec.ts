import { expect, type Page, test } from "@playwright/test";
import { createAccount, signInAs } from "../accounts";

test.use({ storageState: { cookies: [], origins: [] } });

const WITH_PHOTO = "Foto de perfil: trocar ou remover";
const WITHOUT_PHOTO = "Adicionar foto";

function jpegSize(bytes: Buffer) {
	if (bytes.readUInt16BE(0) !== 0xffd8) return undefined;
	let at = 2;
	while (at + 9 < bytes.length) {
		const marker = bytes[at + 1] ?? 0;
		if (marker >= 0xc0 && marker <= 0xc2) {
			return {
				height: bytes.readUInt16BE(at + 5),
				width: bytes.readUInt16BE(at + 7),
			};
		}
		at += 2 + bytes.readUInt16BE(at + 2);
	}
	return undefined;
}

async function chooseShowerPhoto(page: Page) {
	await page
		.getByTestId("profile-photo-input")
		.setInputFiles("fixtures/shower-photo.jpg");
	return page.getByRole("dialog", { name: "Ajustar foto" });
}

async function dragPhotoDown(page: Page) {
	const area = await page.getByTestId("crop-area").boundingBox();
	if (!area) throw new Error("Ajustar foto shows no photo to drag");
	const x = area.x + area.width / 2;
	const y = area.y + area.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y + area.height / 3, { steps: 8 });
	await page.mouse.up();
}

test("chooses, adjusts, saves, reloads and removes a profile photo (#590)", async ({
	page,
}) => {
	const account = await createAccount();
	await signInAs(page, account);
	await page.getByRole("button", { name: `Conta de ${account.name}` }).click();
	await page.getByRole("menuitem", { name: "Meu perfil" }).click();
	const top = page.getByRole("button", { name: `Conta de ${account.name}` });

	const editor = await chooseShowerPhoto(page);
	await expect(editor.getByText("Arraste para posicionar")).toBeVisible();
	await expect(editor.getByRole("slider", { name: "Aproximar" })).toBeVisible();
	await dragPhotoDown(page);
	await editor.getByRole("button", { name: "Usar foto" }).click();
	await expect(editor).toBeHidden();

	const circle = page.getByRole("button", { name: WITH_PHOTO });
	await expect(circle.locator("img")).toBeVisible();
	await page.getByRole("button", { name: "Salvar" }).click();
	await expect(page.getByText("Perfil salvo.")).toBeVisible();
	await expect(top.locator("img")).toBeVisible();

	await page.reload();
	await expect(circle.locator("img")).toBeVisible();
	await expect(top.locator("img")).toBeVisible();
	const saved = await circle.locator("img").getAttribute("src");
	const stored = await page.request.get(saved ?? "");
	expect(stored.headers()["content-type"]).toBe("image/jpeg");
	expect(jpegSize(await stored.body())).toEqual({ width: 512, height: 512 });

	await circle.click();
	await page.getByRole("menuitem", { name: "Remover foto" }).click();
	await expect(page.getByRole("button", { name: WITHOUT_PHOTO })).toBeVisible();
	await page.getByRole("button", { name: "Salvar" }).click();
	await expect(page.getByText("Perfil salvo.")).toBeVisible();
	await expect(top.locator("img")).toHaveCount(0);

	await page.reload();
	await expect(page.getByRole("button", { name: WITHOUT_PHOTO })).toBeVisible();
	await expect(top.locator("img")).toHaveCount(0);
});

test("says a file that is not a photo cannot be opened, and keeps the profile (#590)", async ({
	page,
}) => {
	const account = await createAccount();
	await signInAs(page, account);
	await page.goto("/profile");

	await page
		.getByTestId("profile-photo-input")
		.setInputFiles("fixtures/two-page-plan.pdf");

	await expect(
		page.getByText("Não foi possível abrir essa foto. Escolha outra."),
	).toBeVisible();
	await expect(page.getByRole("button", { name: "Salvar" })).toBeDisabled();
	await expect(page.getByRole("button", { name: WITHOUT_PHOTO })).toBeVisible();
});

test("keeps the chosen photo when storage refuses it, and asks before leaving (#590)", async ({
	page,
}) => {
	const account = await createAccount();
	await signInAs(page, account);
	await page.goto("/profile");
	const editor = await chooseShowerPhoto(page);
	await editor.getByRole("button", { name: "Usar foto" }).click();
	await page.route("**/*", (route) =>
		route.request().method() === "PUT" ? route.abort() : route.continue(),
	);

	await page.getByRole("button", { name: "Salvar" }).click();

	await expect(
		page.getByText(
			"Não foi possível salvar. Confira sua conexão e tente de novo.",
		),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: WITH_PHOTO }).locator("img"),
	).toBeVisible();
	await page.getByRole("link", { name: "Obras", exact: true }).click();
	await expect(page.getByText("Sair sem salvar?")).toBeVisible();
});
