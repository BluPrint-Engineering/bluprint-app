import {
	organizationSchema,
	organizationUnitsSchema,
	profileSchema,
} from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { sessionQueryOptions } from "@/features/auth";
import { ApiError, apiFetch } from "@/lib/api";

export const organizationQueryOptions = queryOptions({
	queryKey: ["organization"],
	queryFn: async () => {
		try {
			return await apiFetch("/organization", organizationSchema);
		} catch (error) {
			if (
				error instanceof ApiError &&
				error.problem?.code === "ORGANIZATION_NOT_FOUND"
			)
				return null;
			throw error;
		}
	},
	staleTime: 5 * 60 * 1000,
});

export const organizationUnitsQueryOptions = queryOptions({
	queryKey: ["organization", "units"],
	queryFn: () => apiFetch("/organization/units", organizationUnitsSchema),
	staleTime: 0,
});

export function useUpdateProfileMutation() {
	const queryClient = useQueryClient();
	const router = useRouter();
	return useMutation({
		meta: { sessionDraft: "update-profile" },
		// TanStack Query pauses an offline mutation by default; failing it tells the person at once
		networkMode: "always",
		mutationFn: ({ name }: { name: string }) =>
			apiFetch("/me/profile", profileSchema, {
				method: "PATCH",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ name }),
			}),
		// the answer already renewed the session cookies, so this read carries the new name; the router
		// then rebuilds the context the header reads the name from
		onSuccess: async () => {
			await queryClient.refetchQueries({
				queryKey: sessionQueryOptions.queryKey,
			});
			await router.invalidate();
		},
	});
}
