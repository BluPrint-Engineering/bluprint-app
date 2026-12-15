import { lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import type { StructureWizardState } from "../useStructureWizard";
import { TourButton } from "./TourButton";
import { useWizardTour } from "./useWizardTour";

const WizardTour = lazy(() =>
	import("./WizardTour").then(({ WizardTour: tour }) => ({ default: tour })),
);

export function TourLayer({
	slot,
	wizard,
}: {
	slot: HTMLElement | null | undefined;
	wizard: StructureWizardState;
}) {
	const { desktop, extending, steps, wizardStep, checks, form } = wizard;
	const tour = useWizardTour({
		desktop,
		extending,
		towers: form.draft.towers.length,
		mobileStep: steps[wizardStep.step]?.id ?? "towers",
		checking: checks.current !== undefined,
	});
	return (
		<>
			{slot &&
				tour.button.visible &&
				createPortal(
					<TourButton onClick={tour.button.open} buttonRef={tour.button.ref} />,
					slot,
				)}
			{tour.run && (
				<Suspense fallback={null}>
					<WizardTour
						stops={tour.run.stops}
						index={tour.run.index}
						run={tour.run.active}
						desktop={desktop}
						onEvent={tour.onEvent}
					/>
				</Suspense>
			)}
		</>
	);
}
