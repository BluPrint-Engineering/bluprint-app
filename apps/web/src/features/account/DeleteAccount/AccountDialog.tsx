import type { ReactNode } from "react";
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
	Drawer,
	DrawerBody,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { useIsDesktop } from "@/lib/useIsDesktop";

export function AccountDialog({
	open,
	onClose,
	title,
	description,
	action,
	children,
}: {
	open: boolean;
	onClose: () => void;
	title: string;
	description: string;
	action: ReactNode;
	children?: ReactNode;
}) {
	const desktop = useIsDesktop();
	if (desktop)
		return (
			<AlertDialog
				open={open}
				onOpenChange={(value) => {
					if (!value) onClose();
				}}
			>
				<AlertDialogContent onOverlayClick={onClose}>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
					{children}
					<AlertDialogFooter>
						<Button variant="outline" onClick={onClose}>
							Cancelar
						</Button>
						{action}
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		);
	return (
		<Drawer
			open={open}
			onOpenChange={(value) => {
				if (!value) onClose();
			}}
		>
			<DrawerContent role="alertdialog">
				<DrawerHeader>
					<DrawerTitle>{title}</DrawerTitle>
					<DrawerDescription>{description}</DrawerDescription>
				</DrawerHeader>
				{children && <DrawerBody>{children}</DrawerBody>}
				<DrawerFooter className="flex-col">
					{action}
					<Button variant="outline" onClick={onClose}>
						Cancelar
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
