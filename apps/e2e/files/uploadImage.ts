import { readFile } from "node:fs/promises";
import { type APIRequestContext, expect } from "@playwright/test";
import { uuidV7 } from "../../web/src/lib/uuidV7";

export async function uploadImage(
	request: APIRequestContext,
	projectId: string,
	purpose: "plan" | "pin_photo" | "thumbnail",
): Promise<string> {
	const fileId = uuidV7();
	const body = await readFile(
		new URL("../fixtures/floor-plan.jpg", import.meta.url),
	);
	const contentType = "image/jpeg";
	const base = `/api/projects/${projectId}`;
	const link = await request.post(`${base}/files`, {
		data: { id: fileId, purpose, size: body.length, contentType },
	});
	await expect(link).toBeOK();
	const upload: unknown = await link.json();
	if (
		typeof upload !== "object" ||
		upload === null ||
		!("uploadUrl" in upload) ||
		typeof upload.uploadUrl !== "string"
	) {
		throw new Error(`The API did not give the test ${purpose} an upload link`);
	}
	const put = await request.put(upload.uploadUrl, {
		headers: { "content-type": contentType },
		data: body,
	});
	expect(
		put.ok(),
		`The test storage refused the ${purpose} (${put.status()})`,
	).toBe(true);
	await expect(await request.post(`${base}/files/${fileId}/confirm`)).toBeOK();
	return fileId;
}
