import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	api,
	ninth,
	OBRA,
	pathOf,
	sectionOf,
	several,
	towerA,
} from "@/test/locationPage";
import { nth } from "@/test/nth";
import { pendingPinsApi } from "@/test/pendingPinsApi";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogDiscipline,
} from "@/test/structureApi/disciplines";

const [plumbing, electric] = (() => {
	const base = baseCatalog();
	return [nth(base, 1), nth(base, 2)] as const;
})();
const painting = catalogDiscipline("Pintura");
const pool = catalogDiscipline("Piscina");
const catalog = [...baseCatalog(), painting, pool];
const unit = nth(ninth.units, 0);
const hall = nth(ninth.commonAreas, 0);

const unitDisciplines = [plumbing, electric, painting, pool].map(
	({ id, name }) => ({ id, name, applies: id !== pool.id }),
);

function open(
	path: string,
	counts: Parameters<typeof pendingPinsApi>[1],
	overrides: Parameters<typeof combine> = [],
) {
	const stub = stubApi(signedIn, {
		api: combine(
			...overrides,
			(url) =>
				url.pathname === `/api/projects/${OBRA.id}/disciplines`
					? json({ items: catalog })
					: undefined,
			pendingPinsApi(OBRA.id, counts),
			api(several, OBRA, {
				[unit.id]: { disciplines: unitDisciplines },
			}),
		),
	});
	renderAt(path);
	return stub;
}

async function pendingSection() {
	await screen.findByRole("heading", { level: 2, name: "Pendentes" });
	return sectionOf("Pendentes");
}

async function pendingOf(discipline: string) {
	const term = await within(await pendingSection()).findByText(discipline);
	const tile = term.closest("dt")?.parentElement;
	if (!tile) throw new Error(`No pending tile for ${discipline}.`);
	return within(tile).getByRole("definition");
}

function pendingRequests(fetchMock: ReturnType<typeof stubApi>["fetchMock"]) {
	return fetchMock.mock.calls
		.map(([input]) => new URL(String(input), "http://localhost").pathname)
		.filter((path) => path.endsWith("/pending-pins"));
}

describe("#493: pending pins on Local and on the façade", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("shows each discipline's pending pins on Local, zero where none is pending", async () => {
		open(pathOf(unit.id, "local"), {
			byDiscipline: { [unit.id]: { [plumbing.id]: 6, [electric.id]: 1 } },
		});

		expect(await pendingOf("Hidráulica")).toHaveTextContent("6 pendentes");
		expect(await pendingOf("Elétrica")).toHaveTextContent("1 pendente");
		expect(await pendingOf("Pintura")).toHaveTextContent("0 pendentes");
		expect(
			within(sectionOf("Pendentes")).queryByText("Piscina"),
		).not.toBeInTheDocument();
	});

	it("keeps a discipline turned off here on Local while it still has pending pins", async () => {
		open(pathOf(unit.id, "local"), {
			byDiscipline: { [unit.id]: { [pool.id]: 2 } },
		});

		expect(await pendingOf("Piscina")).toHaveTextContent("2 pendentes");
		expect(await pendingOf("Hidráulica")).toHaveTextContent("0 pendentes");
	});

	it("explains the sum behind the help icon of Pendentes", async () => {
		open(pathOf(unit.id, "local"), { byDiscipline: {} });

		await userEvent.click(
			await screen.findByRole("button", { name: "Ajuda: Pendentes" }),
		);

		expect(
			await screen.findByText("Soma os pins pendentes de cada disciplina."),
		).toBeVisible();
		expect(
			screen.getByText(
				"Conta os da planta dela, os da Geral e os da revisão anterior.",
			),
		).toBeVisible();
	});

	it("offers a retry on Local when the counts fail to load", async () => {
		let failing = true;
		open(pathOf(unit.id, "local"), { byDiscipline: {} }, [
			(url) =>
				failing && url.pathname.endsWith(`/${unit.id}/pending-pins`)
					? problem(500, "INTERNAL_ERROR")
					: undefined,
		]);

		const retry = await within(await pendingSection()).findByRole("button", {
			name: "Tentar de novo",
		});
		failing = false;
		await userEvent.click(retry);

		expect(await pendingOf("Hidráulica")).toHaveTextContent("0 pendentes");
	});

	it("puts each location's pending pins in its façade cell, from one request for the project", async () => {
		const { fetchMock } = open(pathOf(towerA.id), {
			byLocation: { [unit.id]: 3, [hall.id]: 1, [ninth.id]: 12 },
		});

		expect(
			await screen.findByRole("link", { name: "Unidade 901, 3 pendentes" }),
		).toHaveTextContent("9013");
		expect(
			screen.getByRole("link", { name: "Hall, 1 pendente" }),
		).toHaveTextContent("Hall1");
		expect(
			screen.getByRole("link", { name: "9º andar, 12 pendentes" }),
		).toHaveTextContent("9º12");
		expect(screen.getByRole("link", { name: "Unidade 902" })).toHaveTextContent(
			/^902$/,
		);
		expect(pendingRequests(fetchMock)).toEqual([
			`/api/projects/${OBRA.id}/pending-pins`,
		]);
	});
});
