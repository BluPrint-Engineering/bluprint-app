import { useEffect, useState } from "react";
import { PAGE_LONG_SIDE, type PdfFile } from "../../pdf/pdfFile";

export type PagePreview =
	| { kind: "none" }
	| { kind: "rendering" }
	| { kind: "ready"; blob: Blob; url: string; width: number; height: number }
	| { kind: "failed" };

export function usePagePreview(
	pdf: PdfFile | null,
	page: number | null,
): PagePreview {
	const [preview, setPreview] = useState<PagePreview>({ kind: "none" });

	useEffect(() => {
		if (!pdf || page === null) {
			setPreview({ kind: "none" });
			return;
		}
		const controller = new AbortController();
		let url: string | null = null;
		setPreview({ kind: "rendering" });
		pdf.renderPage(page, PAGE_LONG_SIDE, controller.signal).then(
			(rendered) => {
				if (controller.signal.aborted) return;
				url = URL.createObjectURL(rendered.blob);
				setPreview({ kind: "ready", url, ...rendered });
			},
			() => {
				if (!controller.signal.aborted) setPreview({ kind: "failed" });
			},
		);
		return () => {
			controller.abort();
			if (url) URL.revokeObjectURL(url);
		};
	}, [pdf, page]);

	return preview;
}
