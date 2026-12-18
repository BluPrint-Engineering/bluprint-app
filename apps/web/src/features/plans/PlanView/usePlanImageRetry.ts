import type { ListedPlan } from "@bluprint/shared";
import { useRef, useState } from "react";
import { useRereadLocationPlans } from "../api/plans";

type ImagePhase = "showing" | "rereading" | "retrying" | "failed";

interface Reread {
	failed: string;
	link: string | undefined;
}

export function usePlanImageRetry(
	projectId: string,
	plan: Pick<ListedPlan, "id" | "locationId" | "imageUrl">,
) {
	const rereadPlans = useRereadLocationPlans(projectId, plan.locationId);
	const [phase, setPhase] = useState<ImagePhase>("showing");
	const [attempt, setAttempt] = useState(0);
	const [drawn, setDrawn] = useState(true);
	const [reread, setReread] = useState<Reread | null>(null);
	const retried = useRef(false);
	// TanStack Query tells the screen about the reread list on a later tick, so until the plan's link changes the link that read handed out is the one to try
	const src =
		reread?.link && reread.failed === plan.imageUrl
			? reread.link
			: plan.imageUrl;

	function rereadAndRetry(waiting: "rereading" | "retrying") {
		retried.current = true;
		setPhase(waiting);
		const failed = plan.imageUrl;
		const retry = (link?: string) => {
			setReread({ failed, link });
			setAttempt((count) => count + 1);
			setPhase("showing");
		};
		rereadPlans().then(
			({ items }) => retry(items.find(({ id }) => id === plan.id)?.imageUrl),
			() => retry(),
		);
	}

	return {
		src,
		phase,
		attempt,
		drawn,
		onImageError() {
			if (phase !== "showing") return;
			setDrawn(false);
			if (retried.current) setPhase("failed");
			else rereadAndRetry("rereading");
		},
		onImageLoad() {
			retried.current = false;
			setDrawn(true);
		},
		retry: () => rereadAndRetry("retrying"),
	};
}
