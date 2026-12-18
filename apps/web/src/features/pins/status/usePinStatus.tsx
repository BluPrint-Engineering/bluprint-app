import type { PinStatus } from "@bluprint/shared";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { type StatusChange, usePinStatusMutation } from "../api/pinStatus";
import { pinWriteError } from "../api/updatePin";
import { PIN_DELIVERED, PIN_GONE } from "../pinText";

function failureText({ pin, status }: StatusChange) {
	const verb = status === "completed" ? "concluir" : "reabrir";
	return `Não foi possível ${verb} o pin ${pin.number}.\nConfira sua conexão e tente de novo.`;
}

export function statusToastId(pinId: string) {
	return `pin-status-${pinId}`;
}

export function usePinStatus(projectId: string, onGone?: () => void) {
	const mutation = usePinStatusMutation(projectId, {
		onSuccess: ({ pin, status }) => {
			if (status !== "completed") {
				toast.dismiss(statusToastId(pin.id));
				return;
			}
			toast(`Pin ${pin.number} concluído.`, {
				id: statusToastId(pin.id),
				action: {
					label: (
						<>
							<Undo2 className="size-4" aria-hidden="true" />
							Desfazer
						</>
					),
					onClick: () => mutation.mutate({ pin, status: "pending" }),
				},
			});
		},
		onError: (error, change) => {
			const kind = pinWriteError(error);
			if (kind === "delivered") {
				toast(PIN_DELIVERED);
			} else if (kind === "gone") {
				toast(PIN_GONE);
				onGone?.();
			} else {
				toast.error(failureText(change));
			}
		},
	});
	return {
		busy: mutation.isPending,
		change: (pin: StatusChange["pin"], status: PinStatus) => {
			if (!mutation.isPending) mutation.mutate({ pin, status });
		},
	};
}
