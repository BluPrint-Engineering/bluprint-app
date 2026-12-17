import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { screenPath } from "@/features/auth";
import { pathOf } from "@/test/locationPage";
import {
	fillOnGeral,
	held,
	pinForm,
	reducedPhoto,
	savePin,
	user,
} from "@/test/newPinForm";
import { pinServer } from "@/test/pinServer";
import {
	geral,
	type PinItem,
	planPinsApi,
	planRegion,
	tapPlan,
	unit,
	water,
} from "@/test/planPins";
import { renderAt } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { expiringServer, signInAgain } from "@/test/sessionExpiry";
import { describeRestorationRows } from "@/test/sessionRestore";

vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage: async () => reducedPhoto(),
}));

describeRestorationRows(import.meta.url);

describe("#490: a pin send the session ends after the person left its plan", () => {
	afterEach(() => {
		localStorage.clear();
		resetStubsAndToasts();
	});

	it("keeps no draft, neither for the plan it was sent from nor for the plan in view", async () => {
		URL.createObjectURL = () => "blob:thumbnail";
		URL.revokeObjectURL = () => undefined;
		const pins: PinItem[] = [];
		const stored = pinServer(pins);
		const answer = held<Response>();
		stored.answerNext(answer.promise);
		const server = expiringServer(
			planPinsApi({ plans: [geral, water], pins, writes: stored.handler }),
		);
		const { router } = renderAt(pathOf(unit.id));
		await tapPlan(geral.name, 0.25, 0.5);
		await pinForm();
		await fillOnGeral();
		await savePin();
		await screen.findByRole("button", { name: "Salvando…" });
		const sentFrom = screenPath(router.state.location);
		await user.click(screen.getByRole("button", { name: /^Hidráulica/ }));
		await planRegion(water.name);
		const inView = screenPath(router.state.location);
		server.endSession();
		answer.release(new Response("{}", { status: 401 }));

		await screen.findByLabelText("E-mail");
		expect(inView).not.toBe(sentFrom);
		expect(
			Object.keys(localStorage).filter((name) =>
				name.startsWith("bluprint.session-draft."),
			),
		).toEqual([]);
		await signInAgain();
		await planRegion(water.name);
		expect(screen.queryByRole("form", { name: "Pin novo" })).toBeNull();
	});
});
