import type { DisciplineBatch } from "@bluprint/shared";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { isProjectDelivered } from "../../../projects/api";
import { useApplyDisciplineBatchMutation } from "../../api/disciplines";
import { isLocationNotFound } from "../../api/errors";
import { batchAppliedText } from "../disciplinesText";

export type BatchProblem = "gone" | "failed";

export function useApplyBatch(projectId: string, onApplied: () => void) {
	const [problem, setProblem] = useState<BatchProblem>();
	const [pending, setPending] = useState(false);
	const sending = useRef(false);
	const apply = useApplyDisciplineBatchMutation(projectId);

	async function send(batch: DisciplineBatch) {
		if (sending.current) return;
		sending.current = true;
		setPending(true);
		setProblem(undefined);
		try {
			const { locations } = await apply.mutateAsync(batch);
			toast.success(batchAppliedText(locations));
			onApplied();
		} catch (failure) {
			if (failure instanceof ApiError && failure.status === 401) return;
			if (isProjectDelivered(failure)) return;
			setProblem(isLocationNotFound(failure) ? "gone" : "failed");
		} finally {
			sending.current = false;
			setPending(false);
		}
	}

	return { problem, pending, send };
}
