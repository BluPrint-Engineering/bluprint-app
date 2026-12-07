import { screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { build, obra, pathOf } from "@/test/locationRemove";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("in a delivered obra", () => {
	test("offers no menu to remove from", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra("delivered"), several).handler,
		});
		renderAt(pathOf(ninth.id));

		await screen.findByRole("heading", { level: 1, name: "9º andar" });

		expect(
			screen.queryByRole("button", { name: /^Ações d/ }),
		).not.toBeInTheDocument();
	});
});
