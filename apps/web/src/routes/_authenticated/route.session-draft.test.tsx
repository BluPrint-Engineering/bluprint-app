import type { OrganizationUnits } from "@bluprint/shared";
import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { project } from "@/test/projectsApi";
import { json, organization, renderAt } from "@/test/renderApp";
import { expiringServer, signInAgain } from "@/test/sessionExpiry";

const UNITS: OrganizationUnits = {
	contracted: 400,
	reserved: 100,
	free: 300,
	reclaimable: 100,
};

const ADMIN = { ...organization, role: "admin" as const };

function newProjectServer() {
	return expiringServer(
		(url, init) => {
			if (url.pathname === "/api/organization/units") return json(UNITS);
			if (url.pathname === "/api/projects" && init?.method === "POST") {
				return json({ ...project(1), name: "Casa Moinhos" }, 201);
			}
			return undefined;
		},
		{ organization: ADMIN },
	);
}

async function fillNewProject(name: string, units: string) {
	const nameField = await screen.findByRole("textbox", {
		name: "Nome da obra",
	});
	await userEvent.type(nameField, name);
	await userEvent.type(
		screen.getByRole("textbox", { name: "Unidades reservadas" }),
		units,
	);
}

describe("session draft", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		onlineManager.setOnline(true);
	});

	test("keeps what was sent when the save comes long after the screen opened", async () => {
		vi.useFakeTimers({
			shouldAdvanceTime: true,
			toFake: [
				"Date",
				"setTimeout",
				"clearTimeout",
				"setInterval",
				"clearInterval",
			],
		});
		try {
			const server = newProjectServer();
			renderAt("/projects/new");
			await fillNewProject("Casa Moinhos", "12");
			await act(() => vi.advanceTimersByTimeAsync(10 * 60 * 1000));
			server.expireNextWrite();
			await userEvent.click(screen.getByRole("button", { name: "Criar obra" }));
			await signInAgain();

			expect(
				await screen.findByRole("textbox", { name: "Nome da obra" }),
			).toHaveValue("Casa Moinhos");
		} finally {
			vi.useRealTimers();
		}
	});

	test("keeps the draft when the same account signs out and comes back", async () => {
		const server = newProjectServer();
		const { router } = renderAt("/projects/new");
		await fillNewProject("Casa Moinhos", "12");
		server.expireNextWrite();
		await userEvent.click(screen.getByRole("button", { name: "Criar obra" }));
		await screen.findByLabelText("E-mail");
		await signInAgain();
		await screen.findByDisplayValue("Casa Moinhos");

		await userEvent.click(
			screen.getByRole("button", { name: "Conta de Ana Ribeiro" }),
		);
		await userEvent.click(screen.getByRole("menuitem", { name: "Sair" }));
		await screen.findByLabelText("E-mail");
		await signInAgain();
		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/projects");
		});
		await router.navigate({ to: "/projects/new" });

		expect(
			await screen.findByRole("textbox", { name: "Nome da obra" }),
		).toHaveValue("Casa Moinhos");
		expect(server.writes).toEqual(["POST /api/projects"]);
	});
});
