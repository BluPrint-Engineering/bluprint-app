import { screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { build, obra, pathOf, user } from "@/test/locationDuplicate";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";

describe("who may duplicate", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("offers nothing on a delivered obra", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra("manager", true), several).handler,
		});
		renderAt(pathOf(ninth.id));

		await screen.findByRole("heading", { name: "9º andar" });

		expect(
			screen.queryByRole("button", { name: "Ações do andar" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Ações da unidade 901" }),
		).not.toBeInTheDocument();
	});

	test("does not offer it on a common area", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(nth(ninth.commonAreas, 0).id));

		await user.click(
			await screen.findByRole("button", { name: "Ações da área comum" }),
		);

		expect(
			screen.queryByRole("menuitem", { name: /Duplicar/ }),
		).not.toBeInTheDocument();
	});
});
