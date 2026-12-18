import type { ListedPlan, Plan } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { planImageLink } from "@/test/planImageLink";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { structureApi } from "@/test/structureApi/structure";

const PROJECT_ID = "0199a1f4-3c2e-7d5a-9b1e-2f4c6a8e0d21";
const GERAL = "0190b100-0000-7000-8000-000000000011";
const user = userEvent.setup({ applyAccept: false, delay: null });

const catalog = [
	catalogDiscipline("Geral", { type: "general", id: GERAL }),
	catalogDiscipline("Hidráulica", { type: "base" }),
	catalogDiscipline("Paisagismo", { type: "extra" }),
];
const PLAN_FILE = "0190b100-0000-7000-8000-000000000013";
const fileIds: string[] = [];

function plan(locationId: string, name: string): Plan {
	return {
		id: "0190b100-0000-7000-8000-000000000012",
		locationId,
		disciplineId: GERAL,
		fileId: PLAN_FILE,
		width: 8,
		height: 8,
		name,
		uploadedBy: null,
		uploadedAt: "2026-12-14T17:30:00.000Z",
		supersededAt: null,
		pendingPins: 3,
	};
}

function api(
	origin: string,
	structure: ReturnType<typeof structureOf>,
	failUploads: { left: number },
	failPlans: { left: number },
) {
	return combine(
		(url, init) => {
			const base = `/api/projects/${PROJECT_ID}`;
			if (url.pathname === `${base}/disciplines`)
				return json({ items: catalog });
			if (url.pathname === `${base}/locations/${origin}/plans`) {
				const listed: ListedPlan = {
					...plan(origin, "Térreo"),
					imageUrl: planImageLink(PLAN_FILE),
				};
				return json({ items: [listed] });
			}
			if (url.pathname === `${base}/files` && init?.method === "POST") {
				if (failUploads.left > 0) {
					failUploads.left -= 1;
					return json(
						{
							type: "about:blank",
							title: "Bad Gateway",
							status: 502,
							code: "STORAGE_UNAVAILABLE",
						},
						502,
					);
				}
				const { id } = JSON.parse(String(init.body)) as { id: string };
				fileIds.push(id);
				return json({ id, uploadUrl: "http://localhost/plan-file" });
			}
			if (url.pathname.endsWith("/confirm")) {
				return json({
					id: url.pathname.split("/").at(-2),
					purpose: "plan",
					contentType: "image/jpeg",
					size: 4,
					width: 8,
					height: 8,
				});
			}
			if (url.pathname === `${base}/plans` && init?.method === "POST") {
				if (failPlans.left > 0) {
					failPlans.left -= 1;
					return json(
						{
							type: "about:blank",
							title: "Conflict",
							status: 409,
							code: "DISCIPLINE_NOT_APPLIED",
						},
						409,
					);
				}
				return json({ items: [plan(origin, "Térreo novo")] });
			}
			return undefined;
		},
		structureApi(PROJECT_ID, structure),
	);
}

async function openDetails(failUploads = { left: 0 }, failPlans = { left: 0 }) {
	URL.createObjectURL = () => "blob:plan";
	URL.revokeObjectURL = () => undefined;
	HTMLImageElement.prototype.decode = function decode() {
		Object.defineProperty(this, "naturalWidth", {
			configurable: true,
			value: 8,
		});
		Object.defineProperty(this, "naturalHeight", {
			configurable: true,
			value: 8,
		});
		return Promise.resolve();
	};
	const level = floor("1º andar", ["101", "102"]);
	const origin = level.units[0]?.id ?? "";
	stubApi(signedIn, {
		api: api(
			origin,
			structureOf([tower("Torre A", [level])]),
			failUploads,
			failPlans,
		),
	});
	renderAt(`/projects/${PROJECT_ID}/plans/new?location=${origin}`);
	await screen.findByRole("heading", { name: "Subir planta" });
	await user.upload(
		screen.getByLabelText("Arquivo da planta", { selector: "input" }),
		new File(["jpeg"], "planta.jpg", { type: "image/jpeg" }),
	);
	await waitFor(() =>
		expect(screen.getByRole("textbox", { name: "Nome da planta" })).toHaveValue(
			"planta",
		),
	);
	return level;
}

describe("plan details and save (#480)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows Substitui and the previous-revision note when the discipline already has a plan", async () => {
		await openDetails();

		expect(screen.getByRole("radio", { name: "Geral" })).toBeInTheDocument();
		expect(
			screen.queryByRole("radio", { name: "Paisagismo" }),
		).not.toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent("Substitui Térreo");
		expect(screen.getByRole("status")).toHaveTextContent(
			"A atual vira revisão anterior, com os pins dela.",
		);
		await user.click(screen.getByRole("radio", { name: "Hidráulica" }));
		expect(screen.queryByText("Substitui Térreo")).toBeNull();
	});

	test("drops the file hint when the name is edited (#480)", async () => {
		await openDetails();
		expect(screen.getByText("Veio do nome do arquivo.")).toBeInTheDocument();

		await user.type(
			screen.getByRole("textbox", { name: "Nome da planta" }),
			" 2",
		);

		expect(screen.queryByText("Veio do nome do arquivo.")).toBeNull();
	});

	test("does not send when the name is empty (#480)", async () => {
		await openDetails();
		await user.clear(screen.getByRole("textbox", { name: "Nome da planta" }));

		expect(
			screen.getByRole("button", { name: "Salvar na 101" }),
		).toBeDisabled();
	});

	test("says how many units the save writes", async () => {
		const level = await openDetails();
		const second = level.units[1]?.name ?? "102";

		expect(screen.getByRole("button", { name: "Salvar na 101" })).toBeEnabled();
		await user.click(screen.getByRole("button", { name: `Unidade ${second}` }));
		expect(
			screen.getByRole("button", { name: "Salvar em 2 unidades" }),
		).toBeEnabled();
	});

	test("starts a new file id when the image changes after a confirmed upload (#480)", async () => {
		fileIds.length = 0;
		await openDetails({ left: 0 }, { left: 1 });
		await user.click(screen.getByRole("button", { name: "Salvar na 101" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Esta disciplina não vale em todos os locais escolhidos.",
		);
		await user.upload(
			screen.getByLabelText("Arquivo da planta", { selector: "input" }),
			new File(["jpeg"], "outra.jpg", { type: "image/jpeg" }),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("textbox", { name: "Nome da planta" }),
			).toHaveValue("outra"),
		);

		expect(screen.queryByRole("alert")).toBeNull();
		await user.click(screen.getByRole("button", { name: "Salvar na 101" }));
		expect(await screen.findByText("Planta salva na 101.")).toBeInTheDocument();
		expect(fileIds).toHaveLength(2);
		expect(fileIds[0]).not.toBe(fileIds[1]);
	});

	test("keeps the form and offers Tentar de novo when the upload fails", async () => {
		await openDetails({ left: 1 });
		await user.clear(screen.getByRole("textbox", { name: "Nome da planta" }));
		await user.type(
			screen.getByRole("textbox", { name: "Nome da planta" }),
			"Planta nova",
		);

		await user.click(screen.getByRole("button", { name: "Salvar na 101" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível salvar a planta. Confira sua conexão e tente de novo.",
		);
		expect(screen.getByRole("textbox", { name: "Nome da planta" })).toHaveValue(
			"Planta nova",
		);
		expect(screen.getByRole("radio", { name: "Geral" })).toBeChecked();
		await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(await screen.findByText("Planta salva na 101.")).toBeInTheDocument();
	});
});
