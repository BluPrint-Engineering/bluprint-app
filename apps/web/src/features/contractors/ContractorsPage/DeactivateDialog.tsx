import type { Contractor } from "@bluprint/shared";
import { MapPin, MapPinOff } from "lucide-react";
import type { ComponentProps } from "react";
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
import {
	DEACTIVATE_FAILED,
	deactivateTitle,
	LEAVES_NEW_PINS,
	pendingStayText,
} from "./contractorsText";

function Facts({
	pendingPins,
	...props
}: ComponentProps<"ul"> & { pendingPins: number }) {
	const facts = [
		{ Icon: MapPinOff, text: LEAVES_NEW_PINS },
		...(pendingPins > 0
			? [{ Icon: MapPin, text: pendingStayText(pendingPins) }]
			: []),
	];
	return (
		<ul className="grid gap-(--space-3)" {...props}>
			{facts.map(({ Icon, text }) => (
				<li
					key={text}
					className="grid grid-cols-[18px_minmax(0,1fr)] gap-(--space-3)"
				>
					<Icon className="mt-px size-4.5 text-muted-foreground" aria-hidden />
					<span className="text-pretty">{text}</span>
				</li>
			))}
		</ul>
	);
}

export function DeactivateDialog({
	contractor,
	pending,
	failed,
	onConfirm,
	onClose,
	returnFocus,
}: {
	contractor: Contractor;
	pending: boolean;
	failed: boolean;
	onConfirm: () => void;
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const desktop = useIsDesktop();

	function handleOpenChange(open: boolean) {
		if (!open && !pending) onClose();
	}

	function focusOpener(event: Event) {
		event.preventDefault();
		returnFocus()?.focus();
	}

	const title = deactivateTitle(contractor.name);
	const facts = <Facts pendingPins={contractor.pendingPins} />;
	const failure = failed && (
		<Alert variant="destructive">
			<AlertDescription>{DEACTIVATE_FAILED}</AlertDescription>
		</Alert>
	);
	const action = (size: "default" | "lg", className?: string) => (
		<Button
			type="button"
			size={size}
			className={className}
			disabled={pending}
			onClick={onConfirm}
		>
			{pending && <Spinner aria-hidden />}
			{pending ? "Desativando…" : "Desativar"}
		</Button>
	);

	if (desktop) {
		return (
			<AlertDialog open onOpenChange={handleOpenChange}>
				<AlertDialogContent
					onOverlayClick={() => handleOpenChange(false)}
					onCloseAutoFocus={focusOpener}
				>
					<AlertDialogTitle className="[overflow-wrap:anywhere]">
						{title}
					</AlertDialogTitle>
					<AlertDialogDescription asChild>{facts}</AlertDialogDescription>
					{failure}
					<AlertDialogFooter>
						<AlertDialogCancel asChild>
							<Button type="button" variant="outline" disabled={pending}>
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
		<Drawer open onOpenChange={handleOpenChange} dismissible={!pending}>
			<DrawerContent role="alertdialog" onCloseAutoFocus={focusOpener}>
				<DrawerHeader>
					<DrawerTitle className="[overflow-wrap:anywhere]">
						{title}
					</DrawerTitle>
				</DrawerHeader>
				<div className="grid gap-(--space-4) px-(--page-pad) pt-(--space-2) pb-(--space-5) text-sm">
					<DrawerDescription asChild>{facts}</DrawerDescription>
					{failure}
				</div>
				<DrawerFooter className="flex-col">
					{action("lg", "w-full")}
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="w-full"
						disabled={pending}
						onClick={onClose}
					>
						Cancelar
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
