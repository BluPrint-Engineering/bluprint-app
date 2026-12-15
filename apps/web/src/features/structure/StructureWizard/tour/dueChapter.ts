import type { TutorialChapter } from "@bluprint/shared";
import { stopsFor, type TourLayout, type TourWhere } from "./tourStops";

export function dueChapter({
	ready,
	seen,
	chapter,
	layout,
	where,
}: {
	ready: boolean;
	seen: ReadonlySet<TutorialChapter>;
	chapter: TutorialChapter;
	layout: TourLayout;
	where: TourWhere;
}): TutorialChapter | undefined {
	if (!ready || seen.has(chapter)) return undefined;
	return stopsFor(chapter, layout, where).length > 0 ? chapter : undefined;
}
