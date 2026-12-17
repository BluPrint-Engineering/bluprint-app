import { type APIRequestContext, expect } from "@playwright/test";
import { uuidV7 } from "../../web/src/lib/uuidV7";
import { uploadImage } from "../files/uploadImage";

export async function createPin(
	request: APIRequestContext,
	{
		projectId,
		planId,
		disciplineId,
		title,
		description,
		x,
		y,
	}: {
		projectId: string;
		planId: string;
		disciplineId?: string;
		title: string;
		description?: string;
		x: number;
		y: number;
	},
): Promise<{ id: string; number: number }> {
	const photo = {
		id: uuidV7(),
		fileId: await uploadImage(request, projectId, "pin_photo"),
		thumbnailId: await uploadImage(request, projectId, "thumbnail"),
	};
	const response = await request.post(`/api/projects/${projectId}/pins`, {
		data: {
			id: uuidV7(),
			planId,
			disciplineId,
			title,
			description,
			x,
			y,
			photos: [photo],
		},
	});
	await expect(response).toBeOK();
	return response.json();
}
