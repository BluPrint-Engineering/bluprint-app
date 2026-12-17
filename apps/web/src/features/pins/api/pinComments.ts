import {
	PIN_COMMENT_MAX_LENGTH,
	type PinEvent,
	type PinEventList,
	pinEventListSchema,
	pinEventSchema,
} from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { apiFetch } from "@/lib/api";

export interface PinCommentFields {
	pinId: string;
	text: string;
}

export function acceptPinComment(
	variables: unknown,
): PinCommentFields | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("pinId" in variables) || typeof variables.pinId !== "string") {
		return undefined;
	}
	if (!("text" in variables) || typeof variables.text !== "string") {
		return undefined;
	}
	return { pinId: variables.pinId, text: variables.text };
}

export function commentTooLong(text: string): boolean {
	return text.trim().length > PIN_COMMENT_MAX_LENGTH;
}

export function pinEventsQueryOptions(projectId: string, pinId: string) {
	return queryOptions({
		queryKey: ["pins", projectId, "pin", pinId, "events"],
		queryFn: ({ signal }) =>
			apiFetch(
				`/projects/${projectId}/pins/${pinId}/events`,
				pinEventListSchema,
				{ signal },
			),
	});
}

function postComment(
	projectId: string,
	fields: PinCommentFields,
): Promise<PinEvent> {
	return apiFetch(
		`/projects/${projectId}/pins/${fields.pinId}/comments`,
		pinEventSchema,
		{
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ text: fields.text.trim() }),
		},
	);
}

export function useCommentMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		meta: { sessionDraft: "comment-pin" },
		mutationFn: (fields: PinCommentFields) => postComment(projectId, fields),
		onSuccess: (event, fields) => {
			const key = pinEventsQueryOptions(projectId, fields.pinId).queryKey;
			const loaded = queryClient.getQueryData<PinEventList>(key);
			if (loaded) {
				queryClient.setQueryData<PinEventList>(key, {
					items: [...loaded.items, event],
				});
			}
			return queryClient.invalidateQueries({ queryKey: key });
		},
		onError: (error) => {
			if (!isProjectDelivered(error)) return;
			return queryClient.invalidateQueries({
				queryKey: projectQueryOptions(projectId).queryKey,
			});
		},
	});
}
