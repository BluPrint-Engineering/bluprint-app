import type { Pin } from "@bluprint/shared";
import { Ellipsis, Lock, MoveRight, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePinMoveOptions } from "../../MovePin/moveContext";
import { moveItem } from "../../MovePin/moveText";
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
	const move = usePinMoveOptions();
	const targets = move?.targetsOf(pin) ?? [];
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
					{targets.map((plan) => (
						<DropdownMenuItem
							key={plan.id}
							onSelect={() => move?.start(pin, plan)}
						>
							<MoveRight aria-hidden="true" />
							{moveItem(plan.name)}
						</DropdownMenuItem>
					))}
					{targets.length > 0 && <DropdownMenuSeparator />}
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
