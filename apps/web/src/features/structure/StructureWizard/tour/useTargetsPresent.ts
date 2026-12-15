import { useEffect, useState } from "react";
import { type TourStop, tourSelector } from "./tourStops";

export function targetsPresent(stops: readonly TourStop[]): boolean {
	return (
		stops.length > 0 &&
		stops.every((stop) => document.querySelector(tourSelector(stop)) !== null)
	);
}

// Runs after every commit on purpose: the wizard mounts the next step's targets in the same commit that changes the chapter.
export function useTargetsPresent(stops: readonly TourStop[]): boolean {
	const [present, setPresent] = useState(false);
	useEffect(() => setPresent(targetsPresent(stops)));
	return present;
}
