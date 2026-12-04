import type { ProjectSummary } from "@bluprint/shared";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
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
import { useIsDesktop } from "@/lib/useIsDesktop";
import { isProjectDelivered, useDeliverProjectMutation } from "../../api";
import { Confirmation } from "./Confirmation";
import { Consequences } from "./Consequences";
import { DeliverAction } from "./DeliverAction";

interface DeliverProjectDialogProps {
	project: ProjectSummary;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function DeliverProjectDialog({
	project,
	open,
	onOpenChange,
}: DeliverProjectDialogProps) {
	const desktop = useIsDesktop();
	const acknowledgementId = useId();
	const acknowledgement = useRef<HTMLButtonElement>(null);
	const [acknowledged, setAcknowledged] = useState(false);
	const shown = useRef(open);
	useEffect(() => {
		shown.current = open;
		return () => {
			shown.current = false;
		};
	}, [open]);

	const deliver = useDeliverProjectMutation(project.id, {
		delivered: (delivered) => {
			toast.success(`Obra “${delivered.name}” entregue.`);
			if (shown.current) onOpenChange(false);
		},
		failed: (failure) => {
			if (isProjectDelivered(failure) && shown.current) onOpenChange(false);
		},
	});
	const sending = deliver.isPending;

	const { reset } = deliver;
	useEffect(() => {
		if (open || sending) return;
		setAcknowledged(false);
		reset();
	}, [open, sending, reset]);

	function handleOpenChange(next: boolean) {
		if (!sending) onOpenChange(next);
	}

	function focusAcknowledgement(event: Event) {
		event.preventDefault();
		acknowledgement.current?.focus();
	}

	const failed = deliver.isError && !isProjectDelivered(deliver.error);

	const consequences = <Consequences />;

	const confirmation = (
		<Confirmation
			checkboxRef={acknowledgement}
			id={acknowledgementId}
			acknowledged={acknowledged}
			sending={sending}
			failed={failed}
			onAcknowledge={setAcknowledged}
		/>
	);

	const action = (size: "default" | "lg", className?: string) => (
		<DeliverAction
			size={size}
			className={className}
			disabled={!acknowledged || sending}
			sending={sending}
			onDeliver={() => deliver.mutate()}
		/>
	);

	const title = `Entregar “${project.name}”?`;

	if (desktop) {
		return (
			<AlertDialog open={open} onOpenChange={handleOpenChange}>
				<AlertDialogContent
					onOpenAutoFocus={focusAcknowledgement}
					onOverlayClick={() => handleOpenChange(false)}
				>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription asChild>
						{consequences}
					</AlertDialogDescription>
					{confirmation}
					<AlertDialogFooter>
						<AlertDialogCancel asChild>
							<Button type="button" variant="outline" disabled={sending}>
								Cancelar
							</Button>
						</AlertDialogCancel>
						{action("default")}
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		);
	}

	return (
		<Drawer open={open} onOpenChange={handleOpenChange} dismissible={!sending}>
			<DrawerContent role="alertdialog" onOpenAutoFocus={focusAcknowledgement}>
				<DrawerHeader>
					<DrawerTitle className="[overflow-wrap:anywhere]">
						{title}
					</DrawerTitle>
				</DrawerHeader>
				<div className="grid gap-(--space-4) px-(--page-pad) pt-(--space-2) pb-(--space-5) text-sm">
					<DrawerDescription asChild>{consequences}</DrawerDescription>
					{confirmation}
				</div>
				<DrawerFooter className="flex-col">
					{action("lg", "w-full")}
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="w-full"
						disabled={sending}
						onClick={() => onOpenChange(false)}
					>
						Cancelar
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
