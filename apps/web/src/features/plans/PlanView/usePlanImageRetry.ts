import { useRef, useState } from "react";
import { useRereadLocationPlans } from "../api/plans";

type ImagePhase = "showing" | "rereading" | "failed";

export function usePlanImageRetry(projectId: string, locationId: string) {
	const rereadPlans = useRereadLocationPlans(projectId, locationId);
	const [phase, setPhase] = useState<ImagePhase>("showing");
	const [attempt, setAttempt] = useState(0);
	const [drawn, setDrawn] = useState(true);
	const retried = useRef(false);

	function rereadAndRetry() {
		retried.current = true;
		setPhase("rereading");
		const retry = () => {
			setAttempt((count) => count + 1);
			setPhase("showing");
		};
		rereadPlans().then(retry, retry);
	}

	return {
		phase,
		attempt,
		drawn,
		onImageError() {
			if (phase !== "showing") return;
			setDrawn(false);
			if (retried.current) setPhase("failed");
			else rereadAndRetry();
		},
		onImageLoad() {
			retried.current = false;
			setDrawn(true);
		},
		retry: rereadAndRetry,
	};
}
