import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	addButton,
	choose,
	dialog,
	openAddPeople,
	openTeamWithAdditions,
	option,
	projectNames,
	search,
	submitButton,
	user,
} from "@/test/addPeopleScreen";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { CASA_MOINHOS, EDIFICIO_LAGO_SUL } from "@/test/teamAdditionsApi";
import { openTeam, teamScreenApi } from "@/test/teamScreen";
import { setViewport } from "@/test/viewport";

afterEach(resetStubsAndToasts);

describe("add people: who may open the form (issue #462)", () => {
	test("gives the manager only the projects they manage, each person entering as Assistente with no role to switch", async () => {
		const { additions } = await openAddPeople({
			role: "manager",
			projects: [CASA_MOINHOS, EDIFICIO_LAGO_SUL],
		});

		expect(projectNames()).toEqual(["Casa Moinhos", "Edifício Lago Sul"]);

		await search("mar");
		expect(await option("Marina Costa")).toHaveTextContent("Assistente");
		await user.click(await option("Marina Costa"));

		expect(
			dialog().queryByRole("button", { name: /^Papel de Marina Costa/ }),
		).toBeNull();
		expect(
			dialog().getByRole("list", { name: "Pessoas escolhidas" }),
		).toHaveTextContent("Marina CostaAssistente");

		await user.click(submitButton("Adicionar 1 pessoa"));
		await screen.findByText("1 pessoa adicionada");
		expect(additions.writes).toEqual([
			{
				people: [{ userId: "marina-costa", role: "assistant" }],
				projectIds: [CASA_MOINHOS.id],
			},
		]);
	});

	test("hides the button from the assistant", async () => {
		await openTeamWithAdditions({ role: "assistant" });

		expect(
			screen.queryByRole("button", { name: "Adicionar pessoas" }),
		).toBeNull();
	});

	test("hides the button on a delivered project", async () => {
		await openTeam(
			teamScreenApi({ role: "admin", status: "delivered" }).handler,
		);

		expect(
			screen.queryByRole("button", { name: "Adicionar pessoas" }),
		).toBeNull();
	});

	test("puts the button in the header on a computer, outside the page body", async () => {
		await openTeamWithAdditions();

		expect(addButton()).toBeVisible();
		expect(screen.getByRole("main")).not.toContainElement(addButton());
	});

	test("opens the form from a bar at the foot of the phone screen and returns focus there on Cancelar", async () => {
		setViewport("phone");
		await openTeamWithAdditions();
		expect(screen.getByRole("main")).toContainElement(addButton());

		await user.click(addButton());
		await choose("gui", "Guilherme Moura");
		await user.click(dialog().getByRole("button", { name: "Cancelar" }));

		expect(addButton()).toHaveFocus();
		await user.click(addButton());
		expect(
			within(
				await screen.findByRole("dialog", { name: "Adicionar pessoas" }),
			).queryByRole("list", { name: "Pessoas escolhidas" }),
		).toBeNull();
	});
});
