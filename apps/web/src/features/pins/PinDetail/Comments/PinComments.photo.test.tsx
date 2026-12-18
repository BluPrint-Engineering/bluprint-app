import type { PinEvent } from "@bluprint/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { pinEventsQueryOptions } from "../../api/pinEvents";
import { PinComments } from "./PinComments";

const PROJECT = "0190a000-0000-7000-8000-000000000010";
const PIN = "0190a000-0000-7000-8000-000000000011";
const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function event(patch: Partial<PinEvent>): PinEvent {
	return {
		id: "0190a000-0000-7000-8000-000000000012",
		type: "comment",
		authorId: "paula",
		authorName: "Paula Rocha",
		authorImage: PHOTO,
		occurredAt: "2026-12-01T12:00:00.000Z",
		text: "Rejunte refeito",
		...patch,
	};
}

function history(items: PinEvent[]) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Infinity } },
	});
	client.setQueryData(pinEventsQueryOptions(PROJECT, PIN).queryKey, { items });
	return render(
		<QueryClientProvider client={client}>
			<PinComments
				projectId={PROJECT}
				pinId={PIN}
				canComment={false}
				onGone={() => {}}
			/>
		</QueryClientProvider>,
	);
}

describe("pin history photo (#593)", () => {
	test("shows the comment author's photo beside the name", () => {
		const { container } = history([event({})]);
		const row = screen.getByRole("listitem");

		expect(row).toHaveTextContent("Paula Rocha");
		expect(row).toHaveTextContent("Rejunte refeito");
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
	});

	test("shows Ex-integrante and the grey circle when the comment author is gone", () => {
		history([
			event({
				authorId: null,
				authorName: null,
				authorImage: null,
			}),
		]);
		const row = screen.getByRole("listitem");

		expect(row).toHaveTextContent("Ex-integrante");
		expect(row.querySelector("[data-testid=deleted-account]")).not.toBeNull();
		expect(row.querySelector("img")).toBeNull();
	});

	test("shows Ex-integrante on an action line without a person circle", () => {
		const { container } = history([
			event({
				id: "0190a000-0000-7000-8000-000000000013",
				type: "completed",
				authorId: null,
				authorName: null,
				authorImage: null,
				text: null,
			}),
		]);
		const row = screen.getByRole("listitem");

		expect(row).toHaveTextContent("Concluiu · Ex-integrante");
		expect(row.querySelector("[data-testid=deleted-account]")).toBeNull();
		expect(container.querySelector("img")).toBeNull();
	});
});
