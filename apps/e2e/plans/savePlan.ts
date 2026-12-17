import { type APIRequestContext, expect } from "@playwright/test";
import { uploadImage } from "../files/uploadImage";

export async function savePlan(
	request: APIRequestContext,
	{
		projectId,
		locationIds,
		disciplineId,
		name,
	}: {
		projectId: string;
		locationIds: string[];
		disciplineId: string;
		name: string;
	},
): Promise<{ id: string }> {
	const fileId = await uploadImage(request, projectId, "plan");
	const response = await request.post(`/api/projects/${projectId}/plans`, {
		data: { fileId, locationIds, disciplineId, name },
	});
	await expect(response).toBeOK();
	const { items }: { items: { id: string }[] } = await response.json();
	const [saved] = items;
	if (!saved) throw new Error(`The API saved no plan named ${name}`);
	return saved;
}
