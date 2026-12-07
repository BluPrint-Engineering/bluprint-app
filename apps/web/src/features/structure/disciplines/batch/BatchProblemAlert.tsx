import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BATCH_FAILED_TEXT, BATCH_GONE_TEXT } from "../disciplinesText";
import type { BatchProblem } from "./useApplyBatch";

export function BatchProblemAlert({ problem }: { problem: BatchProblem }) {
	return (
		<Alert variant="destructive">
			<AlertTitle>Nada mudou</AlertTitle>
			<AlertDescription>
				{problem === "gone" ? BATCH_GONE_TEXT : BATCH_FAILED_TEXT}
			</AlertDescription>
		</Alert>
	);
}
