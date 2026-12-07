import { screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { build, obra, pathOf } from "@/test/locationRemove";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { writableApi } from "@/test/structureApi/writable";

afterEach(resetStubsAndToasts);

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
