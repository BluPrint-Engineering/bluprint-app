import { savedPlansSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { uploadImage } from "@/features/files/uploadImage";
import { apiFetch } from "@/lib/api";
import type { PageArea } from "../pdf/pageArea";

export type PlanDraft = {
	name: string;
	disciplineId: string;
	locationIds: string[];
	fileId: string;
	page: number | null;
	crop: PageArea | null;
	imageKey: string;
};

export type PlanSubmission = PlanDraft & { image: Blob };

function isStringList(value: unknown): value is string[] {
	return (
		Array.isArray(value) && value.every((item) => typeof item === "string")
	);
}

function draftPage(value: unknown): number | null {
	return typeof value === "number" && Number.isInteger(value) && value > 0
		? value
		: null;
}

function draftCrop(value: unknown): PageArea | null {
	if (typeof value !== "object" || value === null) return null;
	const area = value as PageArea;
	if (
		[area.x, area.y, area.width, area.height].every(
			(part) => typeof part === "number",
		)
	) {
		return {
			x: area.x,
			y: area.y,
			width: area.width,
			height: area.height,
		};
	}
	return null;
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
	const page = "page" in variables ? draftPage(variables.page) : null;
	const crop = "crop" in variables ? draftCrop(variables.crop) : null;
	const imageKey =
		"imageKey" in variables && typeof variables.imageKey === "string"
			? variables.imageKey
			: "";
	return { name, disciplineId, locationIds, fileId, page, crop, imageKey };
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
