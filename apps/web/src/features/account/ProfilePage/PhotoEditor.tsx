import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Drawer,
	DrawerBody,
	DrawerContent,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { useIsDesktop } from "@/lib/useIsDesktop";
import type { Crop } from "../photo/cropGeometry";
import { PhotoCrop } from "../photo/PhotoCrop";
import {
	type OpenedPhoto,
	reduceProfilePhoto,
} from "../photo/reduceProfilePhoto";

const TITLE = "Ajustar foto";

export function PhotoEditor({
	photo,
	onCancel,
	onUse,
	onCloseAutoFocus,
}: {
	photo: OpenedPhoto;
	onCancel: () => void;
	onUse: (dataUrl: string) => void;
	onCloseAutoFocus: (event: Event) => void;
}) {
	const desktop = useIsDesktop();
	const [crop, setCrop] = useState<Crop | null>(null);
	const onOpenChange = (open: boolean) => {
		if (!open) onCancel();
	};
	const buttons = (size: "default" | "lg") => (
		<>
			<Button
				type="button"
				variant="outline"
				size={size}
				className="flex-1"
				onClick={onCancel}
			>
				Cancelar
			</Button>
			<Button
				type="button"
				size={size}
				className="flex-1"
				disabled={!crop}
				onClick={() => {
					if (crop) onUse(reduceProfilePhoto(photo.source, crop));
				}}
			>
				Usar foto
			</Button>
		</>
	);
	if (desktop)
		return (
			<Dialog open onOpenChange={onOpenChange}>
				<DialogContent
					aria-describedby={undefined}
					onCloseAutoFocus={onCloseAutoFocus}
				>
					<DialogTitle>{TITLE}</DialogTitle>
					<PhotoCrop src={photo.preview} onChange={setCrop} />
					<DialogFooter>{buttons("default")}</DialogFooter>
				</DialogContent>
			</Dialog>
		);
	return (
		<Drawer open onOpenChange={onOpenChange}>
			<DrawerContent
				aria-describedby={undefined}
				onCloseAutoFocus={onCloseAutoFocus}
			>
				<DrawerHeader>
					<DrawerTitle>{TITLE}</DrawerTitle>
				</DrawerHeader>
				{/* vaul drags the whole sheet down on a vertical drag; this one must move the photo */}
				<DrawerBody data-vaul-no-drag>
					<PhotoCrop src={photo.preview} onChange={setCrop} />
				</DrawerBody>
				<DrawerFooter>{buttons("lg")}</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
