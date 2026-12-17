import type { PageArea } from "../../pdf/pageArea";
import type { OpenedFile } from "../file/openedFile";

export function planImageKey(
	opened: OpenedFile | null,
	page: number | null,
	crop: PageArea | null,
): string {
	if (!opened) return "";
	const file = `${opened.file.name}:${opened.file.size}:${opened.file.lastModified}`;
	const area = crop ? `${crop.x},${crop.y},${crop.width},${crop.height}` : "";
	return `${opened.kind}|${file}|${page ?? ""}|${area}`;
}
