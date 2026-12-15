import {
	type TutorialChapter,
	type TutorialSeen,
	tutorialSeenSchema,
} from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { JSON_HEADERS } from "./reads";

export const tutorialQueryOptions = () =>
	queryOptions({
		queryKey: ["tutorial"],
		queryFn: () => apiFetch("/me/tutorial", tutorialSeenSchema),
		staleTime: Number.POSITIVE_INFINITY,
		retry: 1,
	});

export interface TutorialSeenState {
	ready: boolean;
	chapters: ReadonlySet<TutorialChapter>;
	mark: (chapters: readonly TutorialChapter[]) => void;
}

export function useTutorialSeen(): TutorialSeenState {
	const queryClient = useQueryClient();
	const query = useQuery(tutorialQueryOptions());
	const [inMemory, setInMemory] = useState<readonly TutorialChapter[]>([]);
	const save = useMutation({
		mutationFn: (chapters: readonly TutorialChapter[]) =>
			apiFetch("/me/tutorial", tutorialSeenSchema, {
				method: "PUT",
				headers: JSON_HEADERS,
				body: JSON.stringify({ chapters }),
			}),
		onSuccess: (saved: TutorialSeen) =>
			queryClient.setQueryData(tutorialQueryOptions().queryKey, saved),
	});
	const { mutate } = save;
	const chapters = useMemo(
		() => new Set([...(query.data?.seen ?? []), ...inMemory]),
		[query.data, inMemory],
	);
	const mark = useCallback(
		(marked: readonly TutorialChapter[]) => {
			setInMemory((current) => [...current, ...marked]);
			mutate(marked);
		},
		[mutate],
	);
	return { ready: query.isSuccess, chapters, mark };
}
