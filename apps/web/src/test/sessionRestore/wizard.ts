import type { ProjectSummary } from "@bluprint/shared";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { structureDraftKey } from "@/features/structure";
import { renderAt, signedIn } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { typologiesApi } from "@/test/structureApi/typologies";
import { writableApi } from "@/test/structureApi/writable";
import { toStepOnPhone } from "@/test/structureWizard";
import { ADMIN_PROJECT, CANCEL, SAVE } from "./entries";
import { byRole, type Entry, type Page, textField, user } from "./entry";

export function wizardPage(adding: boolean, remaining: number): Page {
	const summary: ProjectSummary = {
		...ADMIN_PROJECT,
		units: { reserved: 150, used: 150 - remaining },
	};
	const towerB = tower("Torre B", [
		floor("1º andar", ["101", "102"]),
		floor("2º andar", ["201", "202"]),
	]);
	const api = writableApi(summary, structureOf(adding ? [towerB] : []), {
		remaining,
	});
	const server = expiringServer(
		combine(typologiesApi(summary.id, { typologies: [] }), api.handler),
	);
	const path = adding
		? `/projects/${summary.id}/structure/new?tower=${towerB.id}`
		: `/projects/${summary.id}/structure/new`;
	const createLabel = adding
		? /^Adicionar( \d+)? andares?$/
		: /^Criar estrutura$/;
	const createButton = () => screen.findByRole("button", { name: createLabel });
	const leaveAndReturn = {
		cancel: async () => {
			const hasDraft =
				localStorage.getItem(
					structureDraftKey(
						signedIn.user.id,
						summary.id,
						adding ? towerB.id : undefined,
					),
				) !== null;
			await user.click(
				await screen.findByRole("link", { name: "Casa Moinhos" }),
			);
			if (hasDraft)
				await user.click(
					await screen.findByRole("button", { name: "Descartar" }),
				);
			await waitFor(() =>
				expect(
					screen.queryByRole("textbox", { name: "Último andar" }),
				).toBeNull(),
			);
		},
		reenter: async () => {
			cleanup();
			renderAt(path);
			await screen.findByRole("textbox", { name: "Último andar" });
		},
	};
	const textbox =
		(name: string, at = 0) =>
		async () =>
			(await screen.findAllByRole("textbox", { name }))[at];
	const typeIn = async (name: string, value: string, at = 0) => {
		const field = await textbox(name, at)();
		if (!field) throw new Error(`no ${name} ${at}`);
		await user.clear(field);
		await user.type(field, value);
	};
	const valuesOf = async (name: string) =>
		(await screen.findAllByRole("textbox", { name })).map(
			(field) => (field as HTMLInputElement).value,
		);
	const fillTower = async () => {
		if (adding) {
			await typeIn("Último andar", "5");
			await typeIn("Finais", "01, 03");
			return;
		}
		await user.click(await screen.findByRole("radio", { name: "1A, 1B" }));
		await typeIn("Primeiro andar", "2");
		await typeIn("Último andar", "4");
		await typeIn("Finais", "a, d");
		await user.click(await screen.findByRole("button", { name: "Faixa" }));
		await typeIn("Último andar", "6", 1);
		await typeIn("Finais", "B", 1);
		await user.click(await screen.findByRole("button", { name: "Faixa" }));
		await typeIn("Último andar", "7", 2);
		const leisure = (
			await screen.findAllByRole("checkbox", { name: "Andares sem unidades" })
		)[2];
		if (!leisure) throw new Error("no third range");
		await user.click(leisure);
	};
	const overReserve = async () => {
		if (!adding) await typeIn("Primeiro andar", "1");
		await typeIn("Último andar", "5");
		await typeIn("Finais", "01, 03");
	};
	const describeTower: Pick<Entry, "fill" | "expectTyped" | "expectCurrent"> = {
		fill: fillTower,
		expectTyped: async () => {
			expect(
				await screen.findByText("Rascunho restaurado"),
			).toBeInTheDocument();
			if (adding) {
				expect(await valuesOf("Do andar")).toEqual(["3"]);
				expect(await valuesOf("Último andar")).toEqual(["5"]);
				expect(await valuesOf("Finais")).toEqual(["01, 03"]);
				return;
			}
			expect(await valuesOf("Primeiro andar")).toEqual(["2", "5", "7"]);
			expect(await valuesOf("Último andar")).toEqual(["4", "6", "7"]);
			expect(await valuesOf("Finais")).toEqual(["a, d", "B"]);
			expect(
				(
					await screen.findAllByRole("checkbox", {
						name: "Andares sem unidades",
					})
				).map((box) => box.getAttribute("aria-checked")),
			).toEqual(["false", "false", "true"]);
			expect(
				await screen.findByRole("radio", { name: "1A, 1B" }),
			).toBeChecked();
		},
		expectCurrent: async () => {
			expect(await valuesOf("Último andar")).toEqual([""]);
			expect(await valuesOf("Finais")).toEqual([""]);
			if (adding) {
				expect(await valuesOf("Do andar")).toEqual(["3"]);
			} else {
				expect(
					await screen.findByRole("radio", { name: "101, 102" }),
				).toBeChecked();
			}
		},
	};
	const onPreview = async () =>
		(await screen.findAllByRole("heading", { level: 2, hidden: true })).some(
			(heading) => heading.textContent === "Prévia",
		);
	const entries: Record<string, Entry> = {};
	if (remaining > 20) {
		entries.create = {
			open: async () => {},
			...describeTower,
			submit: async () => user.click(await createButton()),
			...leaveAndReturn,
			shows: [],
			request: `POST /api/projects/${summary.id}/structure`,
			...(adding && {
				whileSignedOut: () => {
					towerB.floors.push(floor("3º andar", ["301", "302"], [], 2));
				},
				afterRestore: async () => {
					expect(
						await screen.findByText("A obra já tem o 3º andar."),
					).toBeInTheDocument();
					towerB.floors.pop();
				},
			}),
		};
	} else {
		entries.reservation = {
			open: async () => {
				if (!(await onPreview())) {
					await overReserve();
					await toStepOnPhone("Prévia");
				}
				await user.click(
					await screen.findByRole("button", { name: "Alterar reserva" }),
				);
			},
			...textField("Unidades reservadas", "160", "150"),
			expectTyped: async () => {
				expect(
					await screen.findByText("Rascunho restaurado", {
						selector: "[data-slot='alert-title']",
					}),
				).toBeInTheDocument();
				expect(
					await screen.findByRole("textbox", { name: "Unidades reservadas" }),
				).toHaveValue("160");
				expect(await onPreview()).toBe(true);
			},
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Alterar reserva"],
			focusAfterCancel: byRole("button", "Alterar reserva"),
			focusAfterPlainCancel: byRole("button", "Alterar reserva"),
			focusAfterSave: createButton,
			request: `PATCH /api/projects/${summary.id}/units`,
			...(adding && {
				whileSignedOut: () => {
					towerB.floors.push(floor("3º andar", ["301", "302"], [], 2));
				},
				afterCancel: async () => {
					const taken = "A obra já tem o 3º andar.";
					for (let taps = 0; taps < 6 && !screen.queryByText(taken); taps++) {
						await user.click(
							await screen.findByRole("button", { name: "Voltar" }),
						);
					}
					expect(await screen.findByText(taken)).toBeInTheDocument();
					towerB.floors.pop();
				},
				reenter: leaveAndReturn.reenter,
			}),
		};
	}
	return {
		path,
		...(remaining <= 20 && { phone: true as const }),
		ready: () => screen.findByRole("heading", { level: 1, hidden: true }),
		inline: [],
		entries,
		server,
	};
}
