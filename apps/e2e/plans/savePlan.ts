import { readFile } from "node:fs/promises";
import { type APIRequestContext, expect } from "@playwright/test";
import { uuidV7 } from "../../web/src/lib/uuidV7";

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
) {
	const fileId = uuidV7();
	const body = await readFile(
		new URL("../fixtures/floor-plan.jpg", import.meta.url),
	);
	const contentType = "image/jpeg";
	const base = `/api/projects/${projectId}`;
	const link = await request.post(`${base}/files`, {
		data: { id: fileId, purpose: "plan", size: body.length, contentType },
	});
	await expect(link).toBeOK();
	const upload: unknown = await link.json();
	if (
		typeof upload !== "object" ||
		upload === null ||
		!("uploadUrl" in upload) ||
		typeof upload.uploadUrl !== "string"
	) {
		throw new Error("The API did not give the test plan an upload link");
	}
	const put = await request.put(upload.uploadUrl, {
		headers: { "content-type": contentType },
		data: body,
	});
	expect(put.ok(), `The test storage refused the plan (${put.status()})`).toBe(
		true,
	);
	await expect(await request.post(`${base}/files/${fileId}/confirm`)).toBeOK();
	await expect(
		await request.post(`${base}/plans`, {
			data: { fileId, locationIds, disciplineId, name },
		}),
	).toBeOK();
}
