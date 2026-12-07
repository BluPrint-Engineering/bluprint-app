import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	api,
	pathOf,
	sectionOf,
	typed,
	typedStructure,
} from "@/test/locationPage";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";

describe("floor page with typologies", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows under each unit its typology, with the changes when it has some", async () => {
		stubApi(signedIn, { api: api(typedStructure) });

		renderAt(pathOf(typed.id));

		await screen.findByRole("heading", { level: 1, name: "5º andar" });
		const links = within(sectionOf("Unidades")).getAllByRole("link");
		expect(links.map((link) => link.textContent)).toEqual([
			"501Tipologia A · 2 alterações",
			"502Tipologia B · 1 alteração",
			"503Tipologia A",
			"504Sem tipologia",
		]);
	});
});
