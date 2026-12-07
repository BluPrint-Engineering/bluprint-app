import { focusManager, onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	cardButton,
	createTinta,
	disciplinesRead,
	expectReading,
	isSubtreeRead,
	OBRA,
	openFromCard,
	serverFor,
	toggle,
	user,
} from "@/test/locationBatch";
import { type ApiHandler, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("what the batch shows when a read stops for the connection after it started (ADR 0099)", () => {
	test.each<[string, "201" | "2º andar"]>([
		["the unit's own list", "201"],
		["the floor's units and common areas", "2º andar"],
	])(
		"returns from creating a discipline with Cancelar on while %s waits for the connection, and reads it once it is back",
		async (_, title) => {
			const server = serverFor();
			const onUnit = title === "201";
			const locationId = onUnit ? server.unit201.id : server.second.id;
			const stops = (url: URL) =>
				onUnit
					? url.pathname === `/api/projects/${OBRA.id}/locations/${locationId}`
					: isSubtreeRead(url);
			let armed = false;
			const dropping: ApiHandler = (url, init) => {
				if (armed && stops(url)) {
					return new Promise<Response>((_resolve, reject) => {
						setTimeout(() => {
							onlineManager.setOnline(false);
							reject(new TypeError("Failed to fetch"));
						}, 0);
					});
				}
				const reply = server.handler(url, init);
				if (init?.method === "POST" && url.pathname.endsWith("/disciplines")) {
					armed = true;
				}
				return reply;
			};
			stubApi(signedIn, { api: dropping });
			renderAt(`/projects/${OBRA.id}/locations/${locationId}`);
			await screen.findByRole("heading", { level: 1, name: title });
			await waitFor(() => expect(cardButton()).toBeEnabled());
			await openFromCard();

			await createTinta();

			await waitFor(() => expect(onlineManager.isOnline()).toBe(false));
			await waitFor(expectReading);
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).toBeNull();
			armed = false;
			onlineManager.setOnline(true);
			expect(await disciplinesRead()).toBeVisible();
			await toggle("Tinta");
			await user.click(applyButton());

			await screen.findByText(/^Disciplinas aplicadas a/);
			expect(server.received).toEqual([
				{
					target: onUnit
						? { type: "locations", locationIds: [locationId] }
						: { type: "floor", locationId },
					on: [],
					off: [server.idOf("Tinta")],
				},
			]);
		},
	);
});
