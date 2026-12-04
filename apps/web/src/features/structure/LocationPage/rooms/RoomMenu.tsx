import type { Room } from "@bluprint/shared";
import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function RoomMenu({
	room,
	removeLabel,
	onRename,
	onRemove,
	triggerRef,
}: {
	room: Room;
	removeLabel: string;
	onRename: () => void;
	onRemove: () => void;
	triggerRef: Ref<HTMLButtonElement>;
}) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					ref={triggerRef}
					type="button"
					variant="ghost"
					size="icon"
					aria-label={`Ações do cômodo ${room.name}`}
				>
					<Ellipsis aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem onSelect={onRename}>
					<Pencil aria-hidden="true" />
					Renomear
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem variant="destructive" onSelect={onRemove}>
					<Trash2 aria-hidden="true" />
					{removeLabel}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
