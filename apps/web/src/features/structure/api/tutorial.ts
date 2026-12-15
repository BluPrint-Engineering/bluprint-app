import {
	TUTORIAL_CHAPTERS,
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
import { useCallback, useMemo } from "react";
import { apiFetch } from "@/lib/api";
import { JSON_HEADERS } from "./reads";

export const TUTORIAL_QUERY_KEY = ["tutorial"] as const;

export const tutorialQueryOptions = () =>
	queryOptions({
		queryKey: TUTORIAL_QUERY_KEY,
		queryFn: () => apiFetch("/me/tutorial", tutorialSeenSchema),
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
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
	const save = useMutation({
		mutationFn: (chapters: readonly TutorialChapter[]) =>
			apiFetch("/me/tutorial", tutorialSeenSchema, {
				method: "PUT",
				headers: JSON_HEADERS,
				body: JSON.stringify({ chapters }),
			}),
		onSuccess: (saved: TutorialSeen) =>
			queryClient.setQueryData<TutorialSeen>(
				tutorialQueryOptions().queryKey,
				(current) => ({
					seen: TUTORIAL_CHAPTERS.filter(
						(chapter) =>
							saved.seen.includes(chapter) || current?.seen.includes(chapter),
					),
				}),
			),
	});
	const { mutate } = save;
	const chapters = useMemo(() => new Set(query.data?.seen ?? []), [query.data]);
	const mark = useCallback(
		(marked: readonly TutorialChapter[]) => {
			queryClient.setQueryData<TutorialSeen>(
				tutorialQueryOptions().queryKey,
				(current) =>
					current && {
						seen: TUTORIAL_CHAPTERS.filter(
							(chapter) =>
								current.seen.includes(chapter) || marked.includes(chapter),
						),
					},
			);
			mutate(marked);
		},
		[mutate, queryClient],
	);
	return { ready: query.isSuccess, chapters, mark };
}
