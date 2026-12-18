import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
	applyButton,
	box,
	cardButton,
	disciplinesRead,
	inside,
	isSubtreeRead,
	OBRA,
	open,
	openFromCard,
	resetBatchState,
	select,
	serverFor,
	toggle,
	user,
} from "@/test/locationBatch";
import { nth } from "@/test/nth";
import { type ApiHandler, renderAt, signedIn, stubApi } from "@/test/renderApp";

afterEach(resetBatchState);

describe("what the batch shows, read from the server, after the ruling that it changes only what the person touched (ADR 0099)", () => {
	test("holds the list's place and keeps Aplicar off until the units and common areas are read (#395)", async () => {
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		const server = serverFor();
		const slow: ApiHandler = (url, init) => {
			const reply = server.handler(url, init);
			return isSubtreeRead(url) && reply ? held.then(() => reply) : reply;
		};
		stubApi(signedIn, { api: slow });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());

		await user.click(cardButton());

		expect(inside().getByRole("status")).toHaveTextContent(
			"Lendo as disciplinas dos locais…",
		);
		expect(inside().queryByRole("checkbox")).toBeNull();
		expect(applyButton()).toBeDisabled();
		const placeholders = inside().getAllByRole("listitem", { hidden: true });
		expect(
			inside().getByRole("button", { name: "Nova disciplina" }),
		).toBeDisabled();
		expect(
			inside().getByText("O lote muda só as disciplinas que você tocar."),
		).toBeVisible();
		release();
		const read = await disciplinesRead();
		expect(within(read).getAllByRole("listitem")).toHaveLength(
			placeholders.length,
		);
		expect(box("Pintura")).toBePartiallyChecked();
	});

	test("tells the read failed, reads again on Tentar de novo and puts the focus on the first box", async () => {
		const server = serverFor();
		let reads = 0;
		const failing: ApiHandler = (url, init) => {
			if (isSubtreeRead(url)) {
				reads += 1;
				if (reads <= 4) return Promise.reject(new TypeError("Failed to fetch"));
			}
			return server.handler(url, init);
		};
		stubApi(signedIn, { api: failing });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());

		expect(
			await inside().findByText(
				"Não deu para ler as disciplinas destes locais. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();
		expect(applyButton()).toBeDisabled();

		await user.click(inside().getByRole("button", { name: "Tentar de novo" }));

		const list = await disciplinesRead();
		expect(box("Pintura")).toBePartiallyChecked();
		await waitFor(() =>
			expect(nth(within(list).getAllByRole("checkbox"), 0)).toHaveFocus(),
		);
	});

	test("puts the focus back on Tentar de novo when the read fails again (#395)", async () => {
		const server = serverFor();
		let held: Promise<Response> | undefined;
		let failAgain: () => void = () => {};
		const failing: ApiHandler = (url, init) => {
			if (!isSubtreeRead(url)) return server.handler(url, init);
			return held ?? Promise.reject(new TypeError("Failed to fetch"));
		};
		stubApi(signedIn, { api: failing });
		renderAt(`/projects/${OBRA.id}/locations/${server.second.id}`);
		await screen.findByRole("heading", { level: 1, name: "2º andar" });
		await waitFor(() => expect(cardButton()).toBeEnabled());
		await user.click(cardButton());
		const retry = await inside().findByRole("button", {
			name: "Tentar de novo",
		});
		held = new Promise<Response>((_, reject) => {
			failAgain = () => reject(new TypeError("Failed to fetch"));
		});

		await user.click(retry);
		await waitFor(() => expect(inside().getByRole("status")).toHaveFocus());
		held = undefined;
		failAgain();

		await waitFor(() =>
			expect(
				inside().getByRole("button", { name: "Tentar de novo" }),
			).toHaveFocus(),
		);
	});

	test("rereads the boxes the person did not touch when the floor changes, and keeps the ones touched", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");
		await openFromCard();
		await toggle("Gesso");

		await user.selectOptions(select("Andar"), server.third.id);

		expect(box("Pintura")).toBeChecked();
		expect(box("Gesso")).toBeChecked();
		await user.click(applyButton());
		await screen.findByText("Disciplinas aplicadas a 1 local.");
		expect(server.received).toEqual([
			{
				target: { type: "floor", locationId: server.third.id },
				on: [server.idOf("Gesso")],
				off: [],
			},
		]);
	});
});
