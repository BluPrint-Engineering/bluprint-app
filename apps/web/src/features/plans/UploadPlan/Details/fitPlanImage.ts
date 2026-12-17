import { MAX_FILE_BYTES } from "@bluprint/shared";

export class PlanImageTooLarge extends Error {
	constructor() {
		super("The reduced image is still over the file limit");
		this.name = "PlanImageTooLarge";
	}
}

function accepted(blob: Blob): boolean {
	return (
		blob.size <= MAX_FILE_BYTES &&
		(blob.type === "image/png" || blob.type === "image/jpeg")
	);
}

export async function imageToSave(
	image: Blob,
	redraw: ((signal: AbortSignal) => Promise<Blob>) | null,
	signal: AbortSignal,
): Promise<Blob> {
	if (accepted(image)) return image;
	if (!redraw) throw new PlanImageTooLarge();
	const drawn = await redraw(signal);
	if (!accepted(drawn)) throw new PlanImageTooLarge();
	return drawn;
}
