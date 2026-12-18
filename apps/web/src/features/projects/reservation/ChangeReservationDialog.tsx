import type { ProjectSummary } from "@bluprint/shared";
import { type RefObject, useId } from "react";
import { TextLines } from "@/components/TextLines";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { plural } from "../components/plural";
import { ReservationActions } from "./ReservationActions";
import { ReservationForm } from "./ReservationForm";
import { useChangeReservationForm } from "./useChangeReservationForm";

interface ChangeReservationDialogProps {
	project: ProjectSummary;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	returnFocus: RefObject<HTMLElement | null>;
	onSaved?: () => void;
	opener?: string | undefined;
}

export function ChangeReservationDialog({
	project,
	open,
	onOpenChange,
	returnFocus,
	onSaved,
	opener,
}: ChangeReservationDialogProps) {
	const desktop = useIsDesktop();
	const formId = useId();
	const form = useChangeReservationForm({
		project,
		open,
		onOpenChange,
		onSaved,
		opener,
	});
	const { free, used, saving } = form;

	function focusOpener(event: Event) {
		event.preventDefault();
		returnFocus.current?.focus();
	}

	const context =
		free === undefined
			? !form.unitsFailed && <Skeleton aria-hidden className="h-4 w-4/5" />
			: `A obra usa ${used} ${plural(used, "unidade", "unidades")}.\nA construtora tem ${free} ${plural(free, "livre", "livres")}.`;

	const body = (
		<ReservationForm
			formId={formId}
			unitsFailed={form.unitsFailed}
			saveFailed={form.saveFailed}
			typed={form.typed}
			saving={saving}
			error={form.error}
			remaining={form.remaining}
			remainingBefore={form.remainingBefore}
			freeAfter={form.freeAfter}
			freeBefore={form.freeBefore}
			onRetryUnits={form.retryUnits}
			onType={form.type}
			onTouch={form.touch}
			onSubmit={form.submit}
		/>
	);
	const actionProps = {
		formId,
		saving,
		blocked: form.blocked,
		onCancel: () => form.handleOpenChange(false),
	};

	if (desktop) {
		return (
			<Dialog open={open} onOpenChange={form.handleOpenChange}>
				<DialogContent onCloseAutoFocus={focusOpener}>
					<DialogHeader>
						<DialogTitle>Alterar reserva</DialogTitle>
						<DialogDescription asChild>
							<div>
								<TextLines>{context}</TextLines>
							</div>
						</DialogDescription>
					</DialogHeader>
					{body}
					<DialogFooter className="flex-row-reverse justify-start">
						<ReservationActions {...actionProps} size="default" />
					</DialogFooter>
				</DialogContent>
			</Dialog>
		);
	}

	return (
		<Drawer
			open={open}
			onOpenChange={form.handleOpenChange}
			dismissible={!saving}
		>
			<DrawerContent onCloseAutoFocus={focusOpener}>
				<DrawerHeader>
					<DrawerTitle>Alterar reserva</DrawerTitle>
					<DrawerDescription asChild>
						<div>
							<TextLines>{context}</TextLines>
						</div>
					</DrawerDescription>
				</DrawerHeader>
				<div className="grid px-(--page-pad) pt-(--space-2) pb-(--space-5)">
					{body}
				</div>
				<DrawerFooter className="flex-col">
					<ReservationActions {...actionProps} size="lg" className="w-full" />
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
