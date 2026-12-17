import { type NewProjectList, newProjectListSchema } from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { apiFetch, apiSend } from "@/lib/api";

export const newProjectsQueryKey = ["me", "new-projects"] as const;

export function newProjectsQueryOptions() {
	return queryOptions({
		queryKey: newProjectsQueryKey,
		queryFn: () => apiFetch("/me/new-projects", newProjectListSchema),
	});
}

export function useDismissNewProjects() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => apiSend("/me/new-projects/dismiss", { method: "POST" }),
		onSuccess: () => {
			queryClient.setQueryData<NewProjectList>(newProjectsQueryKey, {
				projects: [],
			});
		},
	});
}
