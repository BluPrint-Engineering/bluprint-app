import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { envSchema } from "../../lib/env";
import { ObjectStorage } from "./object-storage";

config({ path: ["../../.env.local", "../../.env"], quiet: true });

const CONTENT_TYPE = "text/plain";

async function main(): Promise<void> {
	const storage = new ObjectStorage(envSchema.parse(process.env));
	const key = `files-check/${randomUUID()}`;
	const body = `files:check ${new Date().toISOString()}`;

	const upload = await fetch(await storage.createUploadUrl(key, CONTENT_TYPE), {
		method: "PUT",
		headers: { "Content-Type": CONTENT_TYPE },
		body,
	});
	if (!upload.ok) throw new Error(`upload answered ${upload.status}`);
	try {
		const size = await storage.getSize(key);
		if (size !== body.length) throw new Error(`size ${size}`);
		const read = await fetch(await storage.createReadUrl(key));
		if ((await read.text()) !== body) throw new Error("read-back differs");
	} finally {
		await storage.remove(key);
	}
	if ((await storage.getSize(key)) !== null) throw new Error("not deleted");
	console.log("files:check: upload, read and delete passed.");
}

main().catch((error: unknown) => {
	console.error(
		`files:check: ${error instanceof Error ? error.message : String(error)}`,
	);
	process.exit(1);
});
