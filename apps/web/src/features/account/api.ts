import {
	type DeleteAccount,
	organizationSchema,
	organizationUnitsSchema,
	profilePhotoUploadSchema,
	profileSchema,
} from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { sessionQueryOptions } from "@/features/auth";
import { sendToStorage } from "@/features/files/api/files";
import { ApiError, apiFetch, apiSend } from "@/lib/api";
import { photoFile } from "./photo/reduceProfilePhoto";

export function deleteAccount(body: DeleteAccount) {
	return apiSend("/me/deletion", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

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

export type ProfilePhotoChange = { dataUrl: string } | "removed";

export function useUpdateProfileMutation() {
	const queryClient = useQueryClient();
	const router = useRouter();
	return useMutation({
		meta: { sessionDraft: "update-profile" },
		// TanStack Query pauses an offline mutation by default; failing it tells the person at once
		networkMode: "always",
		mutationFn: async ({
			name,
			photo,
		}: {
			name: string;
			photo?: ProfilePhotoChange;
		}) => {
			if (photo && photo !== "removed") {
				const { uploadUrl } = await apiFetch(
					"/me/photo-uploads",
					profilePhotoUploadSchema,
					{ method: "POST" },
				);
				await sendToStorage({
					uploadUrl,
					file: photoFile(photo.dataUrl),
					contentType: "image/jpeg",
				});
			}
			return apiFetch("/me/profile", profileSchema, {
				method: "PATCH",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					name,
					...(photo
						? { photo: photo === "removed" ? "removed" : "uploaded" }
						: {}),
				}),
			});
		},
		// the route context holds its own copy of the session and does not follow the query cache
		onSuccess: async () => {
			await queryClient.refetchQueries({
				queryKey: sessionQueryOptions.queryKey,
			});
			await router.invalidate();
		},
	});
}
