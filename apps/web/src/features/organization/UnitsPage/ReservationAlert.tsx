import { Alert, AlertDescription } from "@/components/ui/alert";
import { overContractedMessage } from "./reservationDrafts";
import type { Failure } from "./useReservationDrafts";

function deliveredMessage(name: string) {
	return `A obra “${name}” foi entregue enquanto você editava e saiu da lista.\nAs outras reservas continuam aqui: confira e salve de novo.`;
}

export function ReservationAlert({
	excess,
	failure,
}: {
	excess: number;
	failure: Failure | undefined;
}) {
	if (excess > 0) {
		return (
			<Alert variant="destructive">
				<AlertDescription>{overContractedMessage(excess)}</AlertDescription>
			</Alert>
		);
	}
	if (failure?.kind === "over-contracted") {
		return (
			<Alert variant="destructive">
				<AlertDescription>
					{overContractedMessage(failure.excess)}
				</AlertDescription>
			</Alert>
		);
	}
	if (failure?.kind === "delivered") {
		return (
			<Alert variant="destructive">
				<AlertDescription>{deliveredMessage(failure.name)}</AlertDescription>
			</Alert>
		);
	}
	return null;
}
