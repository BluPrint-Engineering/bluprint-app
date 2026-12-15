import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";
import { TUTORIAL_QUERY_KEY } from "@/features/structure/api/tutorial";
import { discardSession } from "./api";

it("forgets the chapters the previous person had seen, so the next sign-in in the same tab starts from its own account", () => {
	const queryClient = new QueryClient();
	queryClient.setQueryData(TUTORIAL_QUERY_KEY, { seen: ["structure.towers"] });

	discardSession(queryClient);

	expect(queryClient.getQueryData(TUTORIAL_QUERY_KEY)).toBeUndefined();
});
