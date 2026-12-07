import { focusManager, onlineManager } from "@tanstack/react-query";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	mode,
	open,
	openFromCard,
	serverFor,
} from "@/test/locationBatch";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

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
