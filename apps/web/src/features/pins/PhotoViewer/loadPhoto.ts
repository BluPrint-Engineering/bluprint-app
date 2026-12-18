import { fileUrl } from "@/features/files/fileUrl";

export async function loadPhoto(fileId: string): Promise<Blob> {
	const response = await fetch(fileUrl(fileId));
	if (!response.ok) throw new Error("The photo could not be read");
	return response.blob();
}
