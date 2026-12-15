import type { TutorialChapter } from "@bluprint/shared";
import { stopsFor, type TourLayout } from "./tourStops";

export function dueChapter({
	ready,
	seen,
	chapter,
	layout,
	extending,
}: {
	ready: boolean;
	seen: ReadonlySet<TutorialChapter>;
	chapter: TutorialChapter;
	layout: TourLayout;
	extending: boolean;
}): TutorialChapter | undefined {
	if (!ready || seen.has(chapter)) return undefined;
	return stopsFor(chapter, layout, extending).length > 0 ? chapter : undefined;
}
