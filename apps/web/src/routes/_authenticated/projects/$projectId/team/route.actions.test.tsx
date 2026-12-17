import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { combine } from "@/test/structureApi/combine";
import {
	chooseFromMenu,
	filter,
	holdReadsAfterAWrite,
	onProject,
	openTeam,
	rowNames,
	rowOf,
	teamScreenApi,
} from "@/test/teamScreen";

afterEach(resetStubsAndToasts);

describe("changing a role (E3)", () => {
	test("saves the new role with PUT, moves the row among the managers and says so", async () => {
		const { handler, server } = teamScreenApi({ role: "admin" });
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Gerente");

		expect(
			await screen.findByText("Paula agora é Gerente nesta obra"),
		).toBeVisible();
		expect(server.writes).toEqual([
			{ method: "PUT", userId: "paula-rocha", body: { role: "manager" } },
		]);
		expect(rowNames().slice(0, 2)).toEqual(["Paula Rocha", "Rafael Souza"]);
		expect(rowOf("Paula Rocha").getByText("Gerente")).toBeVisible();
		expect(filter(/^Gerente/)).toHaveAccessibleName("Gerente, 2");
	});

	test("sends nothing when the admin picks the role the person already has", async () => {
		const { handler, server } = teamScreenApi({ role: "admin" });
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Assistente");

		expect(screen.queryByRole("menu")).toBeNull();
		expect(server.writes).toEqual([]);
	});
});

describe("removing someone (E4)", () => {
	test("takes the row off before the server answers, then says who left and offers Desfazer", async () => {
		let answer = () => {};
		const held = new Promise<Response>((resolve) => {
			answer = () => resolve(new Response(null, { status: 204 }));
		});
		const { handler, server } = teamScreenApi({
			role: "manager",
			answer: ({ method }) => (method === "DELETE" ? held : undefined),
		});
		await openTeam(handler);

		await chooseFromMenu("Paula Rocha", "Remover da obra");

		expect(rowNames()).not.toContain("Paula Rocha");
		expect(onProject().getByText("8 pessoas")).toBeInTheDocument();
		expect(screen.queryByText("Paula saiu da obra")).toBeNull();
		answer();
		expect(await screen.findByText("Paula saiu da obra")).toBeVisible();
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeVisible();
		expect(server.writes).toEqual([
			{ method: "DELETE", userId: "paula-rocha", body: {} },
		]);
	});

	test("says who left without waiting for the team to be read again", async () => {
		const { handler, server } = teamScreenApi({ role: "manager" });
		await openTeam(combine(holdReadsAfterAWrite(server.writes), handler));

		await chooseFromMenu("Paula Rocha", "Remover da obra");

		expect(await screen.findByText("Paula saiu da obra")).toBeVisible();
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeVisible();
	});

	test("puts the person back with the role they had when Desfazer is pressed", async () => {
		const { handler, server } = teamScreenApi({ role: "admin" });
		await openTeam(handler);
		await chooseFromMenu("Rafael Souza", "Remover da obra");
		await screen.findByText("Rafael saiu da obra");

		await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));

		await waitFor(() => expect(rowNames()).toContain("Rafael Souza"));
		expect(rowOf("Rafael Souza").getByText("Gerente")).toBeVisible();
		expect(server.writes).toEqual([
			{ method: "DELETE", userId: "rafael-souza", body: {} },
			{ method: "PUT", userId: "rafael-souza", body: { role: "manager" } },
		]);
	});
});
