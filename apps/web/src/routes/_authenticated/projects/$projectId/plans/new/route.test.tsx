import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";

const PROJECT_ID = "0199a1f4-3c2e-7d5a-9b1e-2f4c6a8e0d21";
const PATH = `/projects/${PROJECT_ID}/plans/new`;
const IPHONE_IOS_17 =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1";
const IPHONE_IOS_18 =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const IPAD_DESKTOP_MODE_SAFARI_17 =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15";

const user = userEvent.setup({ applyAccept: false });

function fileOf(name: string, type: string, bytes: number): File {
	return new File([new Uint8Array(bytes)], name, { type });
}

async function openRoute() {
	stubApi(signedIn);
	renderAt(PATH);
	await screen.findByRole("heading", { name: "Subir planta" });
	return screen.getByLabelText<HTMLInputElement>("Arquivo da planta", {
		selector: "input",
	});
}

function fileChoice() {
	return screen.getByRole("region", { name: "Arquivo da planta" });
}

function expectNothingOpened() {
	expect(
		within(fileChoice()).getByRole("button", { name: "Escolher arquivo" }),
	).toBeEnabled();
	expect(screen.queryByRole("list", { name: "Passos" })).toBeNull();
	expect(screen.queryByRole("list", { name: "Páginas do PDF" })).toBeNull();
}

describe("choosing the plan file (#479)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	test("refuses a file over the 50 MB cap and says its size and the limit", async () => {
		const input = await openRoute();

		await user.upload(
			input,
			fileOf("Projeto executivo.pdf", "application/pdf", 52_300_000),
		);

		expect(within(fileChoice()).getByRole("alert")).toHaveTextContent(
			"O arquivo tem 52,3 MB. O limite é 50 MB.",
		);
		expectNothingOpened();
	});

	test("refuses a file that is not PNG, JPEG or PDF and names the accepted types", async () => {
		const input = await openRoute();

		await user.upload(input, fileOf("Planta baixa.dwg", "", 2_400_000));

		expect(within(fileChoice()).getByRole("alert")).toHaveTextContent(
			"Escolha um PNG, JPEG ou PDF.",
		);
		expectNothingOpened();
	});

	test("offers PNG, JPEG and PDF one file at a time on an iPhone with iOS 18", async () => {
		vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_IOS_18);
		const input = await openRoute();

		expect(input).toHaveAttribute(
			"accept",
			"image/png,image/jpeg,application/pdf",
		);
		expect(input).not.toHaveAttribute("multiple");
		expect(
			within(fileChoice()).getByText("PNG, JPEG ou PDF · até 50 MB"),
		).toBeVisible();
		expect(screen.queryByText("PDF pede iOS 18 ou mais novo.")).toBeNull();
	});

	test("offers only images on an iPhone with iOS 17 and says why", async () => {
		vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_IOS_17);
		const input = await openRoute();

		expect(input).toHaveAttribute("accept", "image/png,image/jpeg");
		expect(
			within(fileChoice()).getByText("PDF pede iOS 18 ou mais novo."),
		).toBeVisible();

		await user.upload(
			input,
			fileOf("Planta baixa.pdf", "application/pdf", 1_800_000),
		);

		expect(within(fileChoice()).getByRole("alert")).toHaveTextContent(
			"Escolha um PNG ou JPEG.",
		);
		expectNothingOpened();
	});

	test("offers only images on an iPad in desktop mode with Safari 17 and says why", async () => {
		vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
			IPAD_DESKTOP_MODE_SAFARI_17,
		);
		const input = await openRoute();

		expect(input).toHaveAttribute("accept", "image/png,image/jpeg");
		expect(
			within(fileChoice()).getByText("PNG ou JPEG · até 50 MB"),
		).toBeVisible();
		expect(
			within(fileChoice()).getByText("PDF pede Safari 18 ou mais novo."),
		).toBeVisible();
	});
});
