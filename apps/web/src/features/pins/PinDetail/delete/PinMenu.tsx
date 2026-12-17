import type { Pin } from "@bluprint/shared";
import { Ellipsis, Lock, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DeletePinDialog } from "./DeletePinDialog";
import { useCanDeletePin } from "./useCanDeletePin";

export function PinMenu({
	projectId,
	pin,
	onDeleted,
}: {
	projectId: string;
	pin: Pin;
	onDeleted: () => void;
}) {
	const trigger = useRef<HTMLButtonElement>(null);
	const [confirming, setConfirming] = useState(false);
	const canDelete = useCanDeletePin(projectId, pin);
	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						ref={trigger}
						type="button"
						variant="ghost"
						size="icon"
						aria-label={`Ações do pin ${pin.number}`}
					>
						<Ellipsis aria-hidden="true" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-78">
					{canDelete ? (
						<DropdownMenuItem
							variant="destructive"
							onSelect={() => setConfirming(true)}
						>
							<Trash2 aria-hidden="true" />
							Excluir pin
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem disabled>
							<Lock aria-hidden="true" />
							Só o autor ou o gerente exclui
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			{confirming && (
				<DeletePinDialog
					projectId={projectId}
					pin={pin}
					onClose={() => setConfirming(false)}
					onDeleted={onDeleted}
					returnFocus={() => trigger.current}
				/>
			)}
		</>
	);
}
