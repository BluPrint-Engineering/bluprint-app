import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { contractorOf } from "@/test/contractorsApi";
import { AURORA, contractorsScreenApi } from "@/test/contractorsScreen";
import { project } from "@/test/projectsApi";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";
import { configurationSectionsApi } from "@/test/structureApi/typologies";

afterEach(resetStubsAndToasts);

async function openConfiguration(
	screenApi: ReturnType<typeof contractorsScreenApi>,
) {
	stubApi(signedIn, {
		api: combine(screenApi.handler, configurationSectionsApi(AURORA.id)),
	});
	renderAt(`/projects/${AURORA.id}/configuration`);
	return within(
		await screen.findByRole("region", { name: "Empresas da obra" }),
	);
}

describe("the Empresas da obra line of Configuração", () => {
	test("counts the active and the deactivated contractors and opens their screen", async () => {
		const card = await openConfiguration(contractorsScreenApi());

		expect(await card.findByText("3 ativas · 1 desativada")).toBeVisible();
		await userEvent.click(card.getByRole("link", { name: "Abrir empresas" }));

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Empresas da obra",
			}),
		).toBeVisible();
	});

	test("says the project has no contractor yet", async () => {
		const card = await openConfiguration(
			contractorsScreenApi({ contractors: [] }),
		);

		expect(await card.findByText("Nenhuma empresa cadastrada.")).toBeVisible();
	});

	test("still opens the list of a delivered project, read-only", async () => {
		const card = await openConfiguration(
			contractorsScreenApi({
				summary: { ...project(31, "manager", "delivered"), name: AURORA.name },
				contractors: [contractorOf("Hellers Instalações")],
			}),
		);

		expect(await card.findByText("1 ativa")).toBeVisible();
		expect(card.getByText("Só leitura.")).toBeVisible();
		expect(card.getByRole("link", { name: "Abrir empresas" })).toHaveAttribute(
			"href",
			`/projects/${AURORA.id}/contractors`,
		);
	});
});
