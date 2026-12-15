import { TUTORIAL_CHAPTERS } from "@bluprint/shared";
import {
	stopsFor,
	type TourLayout,
	type TourWhere,
	tourSelector,
} from "./tourStops";
import { targetsPresent } from "./useTargetsPresent";

// Entendi on the walk saves only the chapters whose stops were all shown, so a chapter this layout or mode has no stops for, or one missing a target, stays unseen.
export function fullSequence(layout: TourLayout, where: TourWhere) {
	const shown = TUTORIAL_CHAPTERS.map((chapter) => ({
		chapter,
		stops: stopsFor(chapter, layout, where),
	})).filter(({ stops }) => stops.length > 0);
	return {
		stops: shown
			.flatMap((each) => each.stops)
			.filter((stop) => document.querySelector(tourSelector(stop))),
		completes: shown
			.filter((each) => targetsPresent(each.stops))
			.map((each) => each.chapter),
	};
}
