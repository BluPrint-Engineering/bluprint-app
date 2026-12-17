import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { type UseNavigateResult, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { toast } from "sonner";
import { failureOf, peopleQueryOptions, personQueryOptions } from "../api";
import { FAILURE_TEXT } from "../peopleText";
import { useLeavePeople } from "../useLeavePeople";

export async function backToListGone(
	queryClient: QueryClient,
	navigate: UseNavigateResult<string>,
	userId: string,
) {
	toast.error(FAILURE_TEXT.gone, { id: "person-gone" });
	await navigate({ to: "/people", replace: true });
	queryClient.removeQueries({
		queryKey: personQueryOptions(userId).queryKey,
	});
	await queryClient.invalidateQueries({
		queryKey: peopleQueryOptions.queryKey,
		exact: true,
	});
}

export function usePersonFailure(userId: string) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const leave = useLeavePeople();

	return useCallback(
		(error: unknown) => {
			const failure = failureOf(error);
			if (failure === "forbidden") {
				void leave();
				return;
			}
			if (failure === "gone") {
				void backToListGone(queryClient, navigate, userId);
				return;
			}
			toast.error(FAILURE_TEXT[failure]);
			if (failure !== "failed") {
				void queryClient.invalidateQueries({
					queryKey: personQueryOptions(userId).queryKey,
				});
			}
		},
		[leave, navigate, queryClient, userId],
	);
}
