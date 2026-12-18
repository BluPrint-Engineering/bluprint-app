import type { ReactNode } from "react";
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

export interface ConfirmParts {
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

export function ConfirmSheet(parts: ConfirmParts) {
	const desktop = useIsDesktop();
	return desktop ? <DesktopConfirm {...parts} /> : <PhoneConfirm {...parts} />;
}
