import { focusManager, onlineManager } from "@tanstack/react-query";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	applyButton,
	box,
	inside,
	mode,
	open,
	openFromCard,
	select,
	serverFor,
	user,
} from "@/test/locationBatch";
import { nth } from "@/test/nth";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	focusManager.setFocused(undefined);
	onlineManager.setOnline(true);
	vi.unstubAllGlobals();
	localStorage.clear();
	toast.dismiss();
	setViewport("desktop");
});

describe("choosing the tower and the floor", () => {
	test("offers a tower choice only when the project has more than one", async () => {
		const server = serverFor({ secondTower: true });
		await open(server, server.unit201.id, "201");
		await openFromCard();

		expect(select("Torre")).toHaveValue(server.towerA.id);

		await user.selectOptions(select("Torre"), server.towerB.id);

		expect(select("Andar")).toHaveValue(nth(server.towerB.floors, 0).id);
		expect(box("101")).not.toBeChecked();
		expect(applyButton()).toHaveTextContent(/^Aplicar$/);
		expect(applyButton()).toBeDisabled();
	});

	test("shows the empty sentence and turns the button off for a floor and a tower with nothing", async () => {
		const server = serverFor({ secondTower: true });
		await open(server, server.second.id, "2º andar");
		await openFromCard();

		await user.selectOptions(select("Andar"), server.ground.id);

		expect(
			inside().getByText("Este andar não tem unidade nem área comum."),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();

		await user.click(mode("Uma torre"));
		await user.selectOptions(select("Torre"), server.towerB.id);
		await user.click(mode("Um andar"));
		await user.selectOptions(select("Torre"), server.towerA.id);
		await user.selectOptions(select("Andar"), server.ground.id);
		await user.click(mode("Locais"));

		expect(
			inside().getByText("Este andar não tem unidade nem área comum."),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();
	});
});
