import type { LucideIcon } from "lucide-react";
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

export interface ConfirmPoint {
	Icon: LucideIcon;
	text: string;
}

function Points({ points }: { points: readonly ConfirmPoint[] }) {
	return (
		<ul className="grid gap-(--space-3)">
			{points.map(({ Icon, text }) => (
				<li
					key={text}
					className="grid grid-cols-[18px_minmax(0,1fr)] items-start gap-(--space-3)"
				>
					<Icon className="mt-px size-4.5 text-muted-foreground" aria-hidden />
					<span className="text-pretty">{text}</span>
				</li>
			))}
		</ul>
	);
}

export function ConfirmDialog({
	open,
	onOpenChange,
	title,
	points,
	pending,
	action,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	points: readonly ConfirmPoint[];
	pending: boolean;
	action: (size: "default" | "lg", className?: string) => ReactNode;
}) {
	const desktop = useIsDesktop();
	const handleOpenChange = (next: boolean) => {
		if (!pending) onOpenChange(next);
	};

	if (desktop) {
		return (
			<AlertDialog open={open} onOpenChange={handleOpenChange}>
				<AlertDialogContent onOverlayClick={() => handleOpenChange(false)}>
					<AlertDialogTitle className="[overflow-wrap:anywhere]">
						{title}
					</AlertDialogTitle>
					<AlertDialogDescription asChild>
						<div>
							<Points points={points} />
						</div>
					</AlertDialogDescription>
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
		<Drawer open={open} onOpenChange={handleOpenChange} dismissible={!pending}>
			<DrawerContent role="alertdialog">
				<DrawerHeader>
					<DrawerTitle className="[overflow-wrap:anywhere]">
						{title}
					</DrawerTitle>
				</DrawerHeader>
				<div className="px-(--page-pad) pt-(--space-2) pb-(--space-5) text-sm">
					<DrawerDescription asChild>
						<div>
							<Points points={points} />
						</div>
					</DrawerDescription>
				</div>
				<DrawerFooter className="flex-col">
					{action("lg", "w-full")}
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="w-full"
						disabled={pending}
						onClick={() => handleOpenChange(false)}
					>
						Cancelar
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
