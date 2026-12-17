import type { Pin } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { useIsDesktop } from "@/lib/useIsDesktop";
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

interface ConfirmParts {
	title: string;
	description: ReactNode;
	failure: ReactNode;
	action: (size: "default" | "lg", className?: string) => ReactNode;
	pending: boolean;
	onOpenChange: (open: boolean) => void;
	onCloseAutoFocus: (event: Event) => void;
}

function DesktopConfirm(parts: ConfirmParts) {
	return (
		<AlertDialog open onOpenChange={parts.onOpenChange}>
			<AlertDialogContent
				onOverlayClick={() => parts.onOpenChange(false)}
				onCloseAutoFocus={parts.onCloseAutoFocus}
			>
				<AlertDialogTitle>{parts.title}</AlertDialogTitle>
				<AlertDialogDescription asChild>
					{parts.description}
				</AlertDialogDescription>
				{parts.failure}
				<AlertDialogFooter>
					<AlertDialogCancel asChild>
						<Button type="button" variant="outline" disabled={parts.pending}>
							Cancelar
						</Button>
					</AlertDialogCancel>
					{parts.action("default")}
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

function PhoneConfirm(parts: ConfirmParts) {
	return (
		<Drawer open onOpenChange={parts.onOpenChange} dismissible={!parts.pending}>
			<DrawerContent
				role="alertdialog"
				onCloseAutoFocus={parts.onCloseAutoFocus}
			>
				<DrawerHeader>
					<DrawerTitle>{parts.title}</DrawerTitle>
				</DrawerHeader>
				<div className="grid gap-(--space-4) px-(--page-pad) pt-(--space-2) pb-(--space-5) text-sm">
					<DrawerDescription asChild>{parts.description}</DrawerDescription>
					{parts.failure}
				</div>
				<DrawerFooter className="flex-col">
					{parts.action("lg", "w-full")}
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="w-full"
						disabled={parts.pending}
						onClick={() => parts.onOpenChange(false)}
					>
						Cancelar
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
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
	const desktop = useIsDesktop();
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
	return desktop ? <DesktopConfirm {...parts} /> : <PhoneConfirm {...parts} />;
}
