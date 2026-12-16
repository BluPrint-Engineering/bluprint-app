import { screen } from "@testing-library/react";
import { expect } from "vitest";
import {
	type ContractorWrite,
	contractorOf,
	contractorServer,
} from "@/test/contractorsApi";
import { CATALOG, ELETRICA, HIDRAULICA } from "@/test/contractorsScreen";
import { json } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { combine } from "@/test/structureApi/combine";
import { ADMIN_PROJECT, CANCEL, SAVE } from "./entries";
import {
	byRole,
	click,
	type Entry,
	type Page,
	pick,
	textField,
	user,
} from "./entry";

const rowButton = (name: string) => () =>
	screen.findByRole("button", { name: new RegExp(`^${name}`) });

const hidraulicaBox = () =>
	screen.findByRole("checkbox", { name: "Hidráulica" });

function editEntry(
	open: () => Promise<void>,
	opener: (name: string) => () => Promise<HTMLElement>,
	request: string,
): Entry {
	const name = textField("Nome", "Luz Forte Instalações", "Luz Forte Elétrica");
	return {
		open,
		fill: async () => {
			await name.fill();
			await user.click(await hidraulicaBox());
		},
		expectTyped: async () => {
			await name.expectTyped();
			expect(await hidraulicaBox()).toBeChecked();
		},
		expectCurrent: async () => {
			await name.expectCurrent();
			expect(await hidraulicaBox()).not.toBeChecked();
		},
		submit: SAVE,
		cancel: CANCEL,
		shows: ["Editar empresa"],
		focusAfterCancel: opener("Luz Forte Elétrica"),
		focusAfterSave: opener("Luz Forte Instalações"),
		request,
	};
}

export function contractorsPage(
	phone = false,
	answer?: (write: ContractorWrite, attempt: number) => undefined,
): Page {
	const id = ADMIN_PROJECT.id;
	const base = `/api/projects/${id}/contractors`;
	const luzForte = contractorOf("Luz Forte Elétrica", {
		disciplines: [ELETRICA],
		pendingPins: 6,
	});
	const contractors = contractorServer(
		id,
		[luzForte, contractorOf("Wack Hidráulica", { disciplines: [HIDRAULICA] })],
		answer,
	);
	const server = expiringServer(
		combine((url) => {
			if (url.pathname === `/api/projects/${id}`) return json(ADMIN_PROJECT);
			if (url.pathname === `/api/projects/${id}/disciplines`) {
				return json({ items: CATALOG });
			}
			return undefined;
		}, contractors.handler),
	);
	return {
		path: `/projects/${id}/contractors`,
		...(phone && { phone: true }),
		ready: () => screen.findByRole("region", { name: "Ativas", hidden: true }),
		inline: [],
		entries: {
			createContractor: {
				open: click("button", "Nova empresa"),
				...textField("Nome", "Hellers Instalações", ""),
				submit: SAVE,
				cancel: CANCEL,
				shows: ["Nova empresa"],
				focusAfterCancel: byRole("button", "Nova empresa"),
				focusAfterSave: byRole("button", "Nova empresa"),
				request: `POST ${base}`,
			},
			editFromRow: editEntry(
				async () => user.click(await rowButton("Luz Forte Elétrica")()),
				rowButton,
				`PATCH ${base}/${luzForte.id}`,
			),
			editFromMenu: editEntry(
				() => pick("Ações de Luz Forte Elétrica", "Editar"),
				(name) => byRole("button", `Ações de ${name}`),
				`PATCH ${base}/${luzForte.id}`,
			),
		},
		server,
	};
}
