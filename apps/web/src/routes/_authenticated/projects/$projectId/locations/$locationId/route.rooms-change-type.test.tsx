import type { TypologyList } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	cozinha,
	locationApi,
	OBRA,
	openUnit,
	roomNames,
	sacada,
	sala,
	unit903,
	unitDetail,
} from "@/test/locationRooms";
import { nth } from "@/test/nth";
import { type ApiHandler, json, problem } from "@/test/renderApp";
import { room } from "@/test/structureApi/builders";

const TYPOLOGIES: TypologyList = {
	typologies: [
		{
			id: nth(unit903.typology ? [unit903.typology] : [], 0).id,
			name: "Tipologia A",
			locationType: "unit",
			version: 1,
			rooms: [
				{ id: sala.typologyRoomId ?? "", name: "Sala" },
				{ id: cozinha.typologyRoomId ?? "", name: "Cozinha" },
				{ id: sacada.typologyRoomId ?? "", name: "Sacada" },
			],
			locationCount: 2,
			changedLocationCount: 0,
		},
		{
			id: "0190b000-0000-7000-8000-00000000f001",
			name: "Tipologia B",
			locationType: "unit",
			version: 1,
			rooms: [{ id: "0190b000-0000-7000-8000-00000000f002", name: "Suíte" }],
			locationCount: 1,
			changedLocationCount: 0,
		},
	],
};

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("trocar tipologia (U4)", () => {
	async function openTypeDialog() {
		await userEvent.click(
			screen.getByRole("button", { name: "Trocar tipologia" }),
		);
		return screen.findByRole("dialog", {
			name: "Trocar a tipologia da 903",
		});
	}

	test("lists the typologies with their rooms and Sem tipologia, the current one chosen", async () => {
		const { handler } = locationApi({ typologies: TYPOLOGIES });
		await openUnit(handler);

		const dialog = await openTypeDialog();

		expect(dialog).toHaveTextContent(
			"Os cômodos passam a ser os da tipologia escolhida. Cômodo com pins continua na unidade.",
		);
		const options = await within(dialog).findAllByRole("radio");
		expect(options.map((option) => option.textContent)).toEqual([
			"Tipologia A3 cômodos",
			"Tipologia B1 cômodo",
			"Sem tipologiaCômodos só desta unidade",
		]);
		expect(nth(options, 0)).toBeChecked();
		expect(
			within(dialog).getByRole("button", { name: "Trocar" }),
		).toBeDisabled();
	});

	test("starts the unit over on the chosen typology", async () => {
		const typeB = nth(TYPOLOGIES.typologies, 1);
		const suite = room("Suíte", { fromType: true });
		const { handler, writes } = locationApi({
			typologies: TYPOLOGIES,
			answer: () =>
				json(
					unitDetail({
						typology: { id: typeB.id, name: typeB.name },
						rooms: [suite],
						changes: 0,
					}),
				),
		});
		await openUnit(handler);
		const dialog = await openTypeDialog();

		await userEvent.click(
			await within(dialog).findByRole("radio", { name: /Tipologia B/ }),
		);
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Trocar" }),
		);

		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});
		expect(writes).toEqual([
			{
				method: "PUT",
				path: `/locations/${unit903.id}/typology`,
				body: { typologyId: typeB.id },
			},
		]);
		expect(
			await screen.findByText(
				"A unidade 903 agora segue a tipologia Tipologia B.",
			),
		).toBeInTheDocument();
		expect(roomNames()).toEqual(["Suíte", "Adicionar cômodo"]);
	});

	test("leaves the unit without a typology, keeping the rooms as its own (G4)", async () => {
		const { handler, writes } = locationApi({
			typologies: TYPOLOGIES,
			answer: () =>
				json(
					unitDetail({
						typology: null,
						rooms: [room("Sala"), room("Cozinha")],
						changes: 0,
					}),
				),
		});
		await openUnit(handler);
		const dialog = await openTypeDialog();

		await userEvent.click(
			await within(dialog).findByRole("radio", { name: /Sem tipologia/ }),
		);
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Trocar" }),
		);

		expect(
			await screen.findByText("Os cômodos desta unidade são só dela."),
		).toBeInTheDocument();
		expect(writes[0]?.body).toEqual({ typologyId: null });
		expect(
			screen.getByText("A unidade 903 ficou sem tipologia."),
		).toBeInTheDocument();
	});

	test("says the typologies could not load and offers to try again", async () => {
		let attempts = 0;
		const base = locationApi({ typologies: TYPOLOGIES });
		const handler: ApiHandler = (url, init) => {
			if (url.pathname === `/api/projects/${OBRA.id}/typologies`) {
				attempts += 1;
				return attempts < 5 ? problem(500, "INTERNAL_ERROR") : json(TYPOLOGIES);
			}
			return base.handler(url, init);
		};
		await openUnit(handler);
		const dialog = await openTypeDialog();

		expect(
			await within(dialog).findByText(
				"Não foi possível carregar as tipologias. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Tentar de novo" }),
		);
		expect(
			await within(dialog).findByRole("radio", { name: /Tipologia B/ }),
		).toBeInTheDocument();
	});
});
