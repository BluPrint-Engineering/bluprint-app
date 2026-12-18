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

const TITLE = "Sair sem salvar?";
const DESCRIPTION = "O que você mudou no perfil se perde.";

export function LeaveProfileDialog({
	open,
	onStay,
	onLeave,
}: {
	open: boolean;
	onStay: () => void;
	onLeave: () => void;
}) {
	const desktop = useIsDesktop();
	if (desktop)
		return (
			<AlertDialog
				open={open}
				onOpenChange={(value) => {
					if (!value) onStay();
				}}
			>
				<AlertDialogContent onOverlayClick={onStay}>
					<AlertDialogTitle>{TITLE}</AlertDialogTitle>
					<AlertDialogDescription>{DESCRIPTION}</AlertDialogDescription>
					<AlertDialogFooter>
						<AlertDialogCancel asChild>
							<Button variant="outline">Continuar editando</Button>
						</AlertDialogCancel>
						<Button variant="destructive" onClick={onLeave}>
							Sair sem salvar
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		);
	return (
		<Drawer
			open={open}
			onOpenChange={(value) => {
				if (!value) onStay();
			}}
		>
			<DrawerContent role="alertdialog">
				<DrawerHeader>
					<DrawerTitle>{TITLE}</DrawerTitle>
					<DrawerDescription>{DESCRIPTION}</DrawerDescription>
				</DrawerHeader>
				<DrawerFooter className="flex-col">
					<Button variant="destructive" size="lg" onClick={onLeave}>
						Sair sem salvar
					</Button>
					<Button variant="outline" size="lg" onClick={onStay}>
						Continuar editando
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
