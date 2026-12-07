import { afterEach, describe, expect, test } from "vitest";
import {
	applyButton,
	mode,
	open,
	openFromCard,
	resetBatchState,
	serverFor,
} from "@/test/locationBatch";
import { setViewport } from "@/test/viewport";

afterEach(resetBatchState);

describe("on a phone", () => {
	test("opens the same batch as a drawer", async () => {
		setViewport("phone");
		const server = serverFor();
		await open(server, server.second.id, "2º andar");

		await openFromCard();

		expect(mode("Um andar")).toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 4 locais");
	});
});
