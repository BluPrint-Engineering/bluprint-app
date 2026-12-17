import { savedPlansSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { uploadImage } from "@/features/files/uploadImage";
import { apiFetch } from "@/lib/api";

export type PlanDraft = {
	name: string;
	disciplineId: string;
	locationIds: string[];
	fileId: string;
};

export type PlanSubmission = PlanDraft & { image: Blob };

function isStringList(value: unknown): value is string[] {
	return (
		Array.isArray(value) && value.every((item) => typeof item === "string")
	);
}

export function acceptPlanDraft(variables: unknown): PlanDraft | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (
		!("name" in variables) ||
		!("disciplineId" in variables) ||
		!("locationIds" in variables) ||
		!("fileId" in variables)
	) {
		return undefined;
	}
	const { name, disciplineId, locationIds, fileId } = variables;
	if (typeof name !== "string" || name.trim() === "") return undefined;
	if (typeof disciplineId !== "string" || typeof fileId !== "string") {
		return undefined;
	}
	if (!isStringList(locationIds) || locationIds.length === 0) return undefined;
	return { name, disciplineId, locationIds, fileId };
}

async function createPlan(projectId: string, submission: PlanSubmission) {
	const fileId = await uploadImage({
		projectId,
		purpose: "plan",
		image: submission.image,
		fileId: submission.fileId,
	});
	return apiFetch(`/projects/${projectId}/plans`, savedPlansSchema, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			fileId,
			name: submission.name,
			disciplineId: submission.disciplineId,
			locationIds: submission.locationIds,
		}),
	});
}

export function useCreatePlanMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationKey: ["create-plan", projectId],
		meta: { sessionDraft: "create-plan" },
		networkMode: "always",
		mutationFn: (submission: PlanSubmission) =>
			createPlan(projectId, submission),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["plans", projectId] }),
	});
}
