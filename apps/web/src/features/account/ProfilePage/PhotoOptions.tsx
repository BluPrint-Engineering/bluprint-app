import { Camera, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
	Drawer,
	DrawerBody,
	DrawerContent,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const TITLE = "Foto de perfil";

interface PhotoOptionsProps {
	desktop: boolean;
	disabled: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onReplace: () => void;
	onRemove: () => void;
	onCloseAutoFocus: (event: Event) => void;
	children: ReactNode;
}

function PhoneOptions(props: PhotoOptionsProps) {
	const item = "h-13 justify-start gap-3 px-(--space-2) text-base";
	return (
		<>
			{props.children}
			<Drawer open={props.open} onOpenChange={props.onOpenChange}>
				<DrawerContent
					aria-describedby={undefined}
					onCloseAutoFocus={props.onCloseAutoFocus}
				>
					<DrawerHeader>
						<DrawerTitle>{TITLE}</DrawerTitle>
					</DrawerHeader>
					<DrawerBody role="menu" className="gap-0 pb-(--space-6)">
						<Button
							type="button"
							role="menuitem"
							variant="ghost"
							className={`${item} [&_svg]:text-muted-foreground`}
							onClick={props.onReplace}
						>
							<Camera aria-hidden="true" className="size-5" />
							Trocar foto
						</Button>
						<Button
							type="button"
							role="menuitem"
							variant="ghost"
							className={`${item} text-destructive hover:text-destructive`}
							onClick={props.onRemove}
						>
							<Trash2 aria-hidden="true" className="size-5" />
							Remover foto
						</Button>
					</DrawerBody>
				</DrawerContent>
			</Drawer>
		</>
	);
}

export function PhotoOptions(props: PhotoOptionsProps) {
	if (!props.desktop) return <PhoneOptions {...props} />;
	return (
		<DropdownMenu open={props.open} onOpenChange={props.onOpenChange}>
			<DropdownMenuTrigger asChild disabled={props.disabled}>
				<span className="inline-flex rounded-full">{props.children}</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				aria-label={TITLE}
				className="w-55"
				onCloseAutoFocus={props.onCloseAutoFocus}
			>
				<DropdownMenuItem onSelect={props.onReplace}>
					<Camera aria-hidden="true" />
					Trocar foto
				</DropdownMenuItem>
				<DropdownMenuItem variant="destructive" onSelect={props.onRemove}>
					<Trash2 aria-hidden="true" />
					Remover foto
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
