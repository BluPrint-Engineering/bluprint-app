import type { PDFDocumentProxy } from "pdfjs-dist";

type OutlineNode = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>[number];
type PageRef = Parameters<PDFDocumentProxy["getPageIndex"]>[0];

function isPageRef(value: unknown): value is PageRef {
	return (
		typeof value === "object" &&
		value !== null &&
		"num" in value &&
		"gen" in value &&
		typeof value.num === "number" &&
		typeof value.gen === "number"
	);
}

function* depthFirst(nodes: readonly OutlineNode[]): Generator<OutlineNode> {
	for (const node of nodes) {
		yield node;
		yield* depthFirst(node.items);
	}
}

async function pageIndexOf(
	doc: PDFDocumentProxy,
	dest: OutlineNode["dest"],
): Promise<number | null> {
	const explicit =
		typeof dest === "string" ? await doc.getDestination(dest) : dest;
	const target: unknown = explicit?.[0];
	if (typeof target === "number") return target;
	if (isPageRef(target)) return doc.getPageIndex(target);
	return null;
}

export async function pageTitles(
	doc: PDFDocumentProxy,
): Promise<(string | null)[]> {
	const titles: (string | null)[] = Array.from(
		{ length: doc.numPages },
		() => null,
	);
	const outline = await doc.getOutline().catch(() => null);
	for (const node of depthFirst(outline ?? [])) {
		const title = node.title.trim();
		if (!title) continue;
		const index = await pageIndexOf(doc, node.dest).catch(() => null);
		if (index === null || index < 0 || index >= titles.length) continue;
		titles[index] ??= title;
	}
	return titles;
}
