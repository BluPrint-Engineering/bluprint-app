import { useEffect, useState } from "react";
import { type PdfFile, THUMBNAIL_LONG_SIDE } from "../../pdf/pdfFile";

export type Thumbnail = string | "failed" | undefined;

export function useThumbnails(pdf: PdfFile): readonly Thumbnail[] {
	const [thumbnails, setThumbnails] = useState<Thumbnail[]>([]);

	useEffect(() => {
		const controller = new AbortController();
		const made: string[] = [];
		const show = (index: number, thumbnail: Thumbnail) =>
			setThumbnails((shown) => {
				const next = [...shown];
				next[index] = thumbnail;
				return next;
			});
		setThumbnails([]);
		void (async () => {
			for (let index = 0; index < pdf.pageCount; index++) {
				try {
					const page = await pdf.renderPage(
						index + 1,
						THUMBNAIL_LONG_SIDE,
						controller.signal,
					);
					if (controller.signal.aborted) return;
					const url = URL.createObjectURL(page.blob);
					made.push(url);
					show(index, url);
				} catch {
					if (controller.signal.aborted) return;
					show(index, "failed");
				}
			}
		})();
		return () => {
			controller.abort();
			for (const url of made) URL.revokeObjectURL(url);
		};
	}, [pdf]);

	return thumbnails;
}
