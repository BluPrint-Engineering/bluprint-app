import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { json } from "@/test/renderApp";
import { useTutorialSeen } from "./tutorial";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("useTutorialSeen", () => {
	it("keeps a chapter marked after a slower save of an earlier chapter answers later", async () => {
		const releases: (() => void)[] = [];
		vi.stubGlobal(
			"fetch",
			vi.fn((_url: string, init?: RequestInit) => {
				if (init?.method !== "PUT") return json({ seen: [] });
				const { chapters } = JSON.parse(String(init.body)) as {
					chapters: string[];
				};
				const answer =
					chapters[0] === "structure.towers"
						? ["structure.towers"]
						: ["structure.towers", "structure.areas"];
				return new Promise((resolve) => {
					releases.push(() => resolve(json({ seen: answer })));
				});
			}),
		);
		const queryClient = new QueryClient();
		const { result } = renderHook(() => useTutorialSeen(), {
			wrapper: ({ children }: { children: ReactNode }) => (
				<QueryClientProvider client={queryClient}>
					{children}
				</QueryClientProvider>
			),
		});
		await waitFor(() => expect(result.current.ready).toBe(true));

		act(() => result.current.mark(["structure.towers"]));
		act(() => result.current.mark(["structure.areas"]));
		await waitFor(() => expect(releases).toHaveLength(2));
		await act(async () => releases[1]?.());
		await act(async () => releases[0]?.());

		await waitFor(() =>
			expect([...result.current.chapters]).toEqual([
				"structure.towers",
				"structure.areas",
			]),
		);
	});
});
