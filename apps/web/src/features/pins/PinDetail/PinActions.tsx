import type { Pin } from "@bluprint/shared";
import { Check, Pencil, Undo2 } from "lucide-react";
import type { Ref } from "react";
import { BottomBar } from "@/components/BottomBar";
import { Button } from "@/components/ui/button";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { usePinStatus } from "../status/usePinStatus";

export function PinActions({
	projectId,
	pin,
	editRef,
	onEdit,
	onGone,
}: {
	projectId: string;
	pin: Pin;
	editRef?: Ref<HTMLButtonElement>;
	onEdit: () => void;
	onGone: () => void;
}) {
	const desktop = useIsDesktop();
	const status = usePinStatus(projectId, onGone);
	const done = pin.status === "completed";
	const size = desktop ? "default" : "lg";
	const buttons = (
		<>
			<Button
				ref={editRef}
				type="button"
				variant="outline"
				size={size}
				className="flex-1"
				onClick={onEdit}
			>
				<Pencil aria-hidden="true" />
				Editar
			</Button>
			<Button
				type="button"
				variant={done ? "outline" : "default"}
				size={size}
				aria-disabled={status.busy || undefined}
				className="flex-2 aria-disabled:opacity-50"
				onClick={() => status.change(pin, done ? "pending" : "completed")}
			>
				{done ? <Undo2 aria-hidden="true" /> : <Check aria-hidden="true" />}
				{done ? "Reabrir" : "Concluir"}
			</Button>
		</>
	);
	if (desktop) return <div className="flex gap-(--space-2)">{buttons}</div>;
	return <BottomBar>{buttons}</BottomBar>;
}
