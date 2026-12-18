import type { Plan } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ninth, OBRA, pathOf } from "@/test/locationPage";
import {
	geral,
	plan,
	planPinsApi,
	planRegion,
	unit,
	water,
} from "@/test/planPins";
import {
	type ApiHandler,
	json,
	problem,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";

const base = `/api/projects/${OBRA.id}`;
const reads = {
	project: base,
	disciplines: `${base}/disciplines`,
	location: `${base}/locations/${unit.id}`,
	plans: `${base}/locations/${unit.id}/plans`,
};

function held() {
	let answer: (response: Promise<Response>) => void = () => {};
	const response = new Promise<Response>((resolve) => {
		answer = resolve;
	});
	return { response, answer };
}

function open(path: string, plans: Plan[], first?: ApiHandler) {
	const screenApi = planPinsApi({ plans, pins: [] });
	const { fetchMock } = stubApi(signedIn, {
		api: first ? combine(first, screenApi) : screenApi,
	});
	renderAt(path);
	return { fetchMock };
}

function requested(fetchMock: Mock) {
	return fetchMock.mock.calls.map(
		([input]) => new URL(String(input), "http://localhost").pathname,
	);
}

function watchPlanImages() {
	const sources = vi.spyOn(HTMLImageElement.prototype, "src", "set");
	return () =>
		sources.mock.calls
			.map(([source]) => String(source))
			.filter((source) => source.startsWith("/api/files/"));
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("#620: the location route reads the plan before the screen asks", () => {
	it("starts the plans and the discipline catalog while the location is still on its way", async () => {
		const location = held();
		const { fetchMock } = open(pathOf(unit.id), [geral], (url) =>
			url.pathname === reads.location ? location.response : undefined,
		);
		await waitFor(() =>
			expect(requested(fetchMock)).toEqual(
				expect.arrayContaining([reads.plans, reads.disciplines]),
			),
		);
		expect(
			screen.getByRole("status", { name: "Carregando local" }),
		).toBeVisible();
	});

	it("asks for the chosen plan's image while the screen still waits for the project", async () => {
		const project = held();
		const planImages = watchPlanImages();
		open(`${pathOf(unit.id)}?plan=${water.id}`, [geral, water], (url) =>
			url.pathname === reads.project ? project.response : undefined,
		);
		await waitFor(() =>
			expect(planImages()).toEqual([`/api/files/${water.fileId}`]),
		);
		expect(
			screen.getByRole("status", { name: "Carregando local" }),
		).toBeVisible();
	});

	it("asks for no image for a floor, which opens on Local", async () => {
		const planImages = watchPlanImages();
		const floorPlan = {
			...plan("Planta do 9º andar", geral.disciplineId),
			locationId: ninth.id,
		};
		open(pathOf(ninth.id), [], (url) =>
			url.pathname === `${base}/locations/${ninth.id}/plans`
				? json({ items: [floorPlan] })
				: undefined,
		);
		expect(await screen.findByRole("radio", { name: "Local" })).toBeChecked();
		expect(await screen.findByRole("link", { name: /^901/ })).toBeVisible();
		expect(planImages()).toEqual([]);
	});

	it("keeps the screen's retries when a plan read fails while the screen waits on it", async () => {
		const first = held();
		let planReads = 0;
		open(pathOf(unit.id), [geral], (url) => {
			if (url.pathname !== reads.plans) return undefined;
			planReads += 1;
			return planReads === 1 ? first.response : json({ items: [geral] });
		});
		expect(
			await screen.findByRole("status", { name: "Carregando plantas" }),
		).toBeVisible();
		first.answer(problem(500, "INTERNAL_ERROR"));
		expect(await planRegion(geral.name)).toBeVisible();
		expect(planReads).toBe(2);
		expect(
			screen.queryByText("Não foi possível carregar as plantas"),
		).not.toBeInTheDocument();
	});
});
