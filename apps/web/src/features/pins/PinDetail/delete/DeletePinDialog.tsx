import type { Pin } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { type ConfirmParts, ConfirmSheet } from "@/components/ConfirmSheet";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { deletePinError, useDeletePinMutation } from "../../api/deletePin";
import { pinEventsQueryOptions } from "../../api/pinEvents";
import { PIN_DELIVERED, PIN_GONE } from "../../pinText";
import { statusToastId } from "../../status/usePinStatus";
import {
	COUNT_FAILED,
	DELETE_FAILED,
	DELETE_FORBIDDEN,
	leavesWithText,
} from "./deleteText";

function useLeavesWith(projectId: string, pin: Pin) {
	const events = useQuery(pinEventsQueryOptions(projectId, pin.id));
	if (events.data) {
		const comments = events.data.items.filter(
			({ type }) => type === "comment",
		).length;
		return leavesWithText(pin.photos.length, comments);
	}
	if (events.isError || events.fetchStatus === "paused") return COUNT_FAILED;
	return "Contando fotos e comentários…";
}

function useDelete(
	projectId: string,
	pin: Pin,
	onClose: () => void,
	onDeleted: () => void,
) {
	const remove = useDeletePinMutation(projectId, {
		onSuccess: () => {
			toast.dismiss(statusToastId(pin.id));
			toast(`Pin ${pin.number} excluído.`);
			onDeleted();
		},
		onError: (kind) => {
			if (kind === "other") return;
			const text = { delivered: PIN_DELIVERED, gone: PIN_GONE };
			toast(kind === "forbidden" ? DELETE_FORBIDDEN : text[kind]);
			if (kind === "gone") onDeleted();
			else onClose();
		},
	});
	return {
		pending: remove.isPending,
		failed: remove.isError && deletePinError(remove.error) === "other",
		confirm: () => remove.mutate(pin),
	};
}

export function DeletePinDialog({
	projectId,
	pin,
	onClose,
	onDeleted,
	returnFocus,
}: {
	projectId: string;
	pin: Pin;
	onClose: () => void;
	onDeleted: () => void;
	returnFocus: () => HTMLElement | null;
}) {
	const leaves = useLeavesWith(projectId, pin);
	const { pending, failed, confirm } = useDelete(
		projectId,
		pin,
		onClose,
		onDeleted,
	);
	const parts: ConfirmParts = {
		title: `Excluir o pin ${pin.number}?`,
		description: <p className="text-pretty">{leaves}</p>,
		failure: failed && (
			<Alert variant="destructive">
				<AlertDescription>{DELETE_FAILED}</AlertDescription>
			</Alert>
		),
		action: (size, className) => (
			<Button
				type="button"
				variant="destructive"
				size={size}
				className={className}
				disabled={pending}
				onClick={confirm}
			>
				{pending ? <Spinner aria-hidden /> : <Trash2 aria-hidden="true" />}
				{pending ? "Excluindo…" : "Excluir pin"}
			</Button>
		),
		pending,
		onOpenChange: (open) => {
			if (!open && !pending) onClose();
		},
		onCloseAutoFocus: (event) => {
			event.preventDefault();
			returnFocus()?.focus();
		},
	};
	return <ConfirmSheet {...parts} />;
}
