import { API_PREFIX } from "@/lib/api";

export function fileUrl(fileId: string): string {
	return `${API_PREFIX}/files/${fileId}`;
}
