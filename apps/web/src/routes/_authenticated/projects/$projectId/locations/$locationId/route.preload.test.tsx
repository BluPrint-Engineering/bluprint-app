import type { Plan } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { locationQueryOptions } from "@/features/structure/api/reads";
import { ninth, OBRA, pathOf } from "@/test/locationPage";
import {
	geral,
	pinsReadIn,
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
	structure: `${base}/structure`,
	disciplines: `${base}/disciplines`,
	location: `${base}/locations/${unit.id}`,
	plans: `${base}/locations/${unit.id}/plans`,
};

function held() {
	let answer: (response: Promise<Response> | Response) => void = () => {};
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
	const { router, queryClient } = renderAt(path);
	const answerFor = (readPath: string) => {
		const answer = screenApi(new URL(readPath, "http://localhost"));
		if (!answer)
			throw new Error(`The screen API has no answer for ${readPath}`);
		return answer;
	};
	return { fetchMock, router, queryClient, answerFor };
}

function requested(fetchMock: Mock) {
	return fetchMock.mock.calls.map(
		([input]) => new URL(String(input), "http://localhost").pathname,
	);
}

function timesRead(fetchMock: Mock) {
	const paths = requested(fetchMock);
	return Object.fromEntries(
		Object.entries(reads).map(([read, path]) => [
			read,
			paths.filter((requestedPath) => requestedPath === path).length,
		]),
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

	it("asks for the chosen plan's image while the screen still waits for the project, and reads nothing twice once it answers", async () => {
		const project = held();
		const planImages = watchPlanImages();
		const { fetchMock } = open(
			`${pathOf(unit.id)}?plan=${water.id}`,
			[geral, water],
			(url) => (url.pathname === reads.project ? project.response : undefined),
		);
		await waitFor(() =>
			expect(planImages()).toEqual([`/api/files/${water.fileId}`]),
		);
		expect(
			screen.getByRole("status", { name: "Carregando local" }),
		).toBeVisible();

		project.answer(json(OBRA));
		expect(await planRegion(water.name)).toBeVisible();
		await pinsReadIn();
		expect(timesRead(fetchMock)).toEqual({
			project: 1,
			structure: 1,
			disciplines: 1,
			location: 1,
			plans: 1,
		});
	});

	it("leaves the project page reading the project and its structure again when the person goes back to it", async () => {
		const { fetchMock, router } = open(pathOf(unit.id), [geral]);
		expect(await planRegion(geral.name)).toBeVisible();
		await pinsReadIn();

		await router.navigate({
			to: "/projects/$projectId",
			params: { projectId: OBRA.id },
		});
		await waitFor(() =>
			expect(timesRead(fetchMock)).toMatchObject({ project: 2, structure: 2 }),
		);
	});

	it("reads the plans again when the person turns to Planta on a unit the link opened on Local", async () => {
		const { fetchMock, router } = open(pathOf(unit.id), [geral]);
		expect(await planRegion(geral.name)).toBeVisible();
		await router.navigate({
			to: "/projects/$projectId",
			params: { projectId: OBRA.id },
		});

		router.history.push(pathOf(unit.id, "local"));
		expect(await screen.findByRole("radio", { name: "Local" })).toBeChecked();
		await userEvent.click(screen.getByRole("radio", { name: "Planta" }));
		expect(await planRegion(geral.name)).toBeVisible();
		await waitFor(() => expect(timesRead(fetchMock).plans).toBe(2));
	});

	it("asks for no image of a unit the person left before it answered", async () => {
		const location = held();
		const planImages = watchPlanImages();
		const { fetchMock, router, queryClient, answerFor } = open(
			pathOf(unit.id),
			[geral],
			(url) =>
				url.pathname === reads.location ? location.response : undefined,
		);
		await waitFor(() => expect(requested(fetchMock)).toContain(reads.plans));

		await router.navigate({
			to: "/projects/$projectId",
			params: { projectId: OBRA.id },
		});
		location.answer(answerFor(reads.location));
		await waitFor(() =>
			expect(
				queryClient.getQueryState(
					locationQueryOptions(OBRA.id, unit.id).queryKey,
				)?.status,
			).toBe("success"),
		);
		expect(planImages()).not.toContain(`/api/files/${geral.fileId}`);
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
