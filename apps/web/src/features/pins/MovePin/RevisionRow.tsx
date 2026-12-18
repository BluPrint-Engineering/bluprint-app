import type { Plan, Room } from "@bluprint/shared";
import { Layers } from "lucide-react";
import { useState } from "react";
import type { MovablePin } from "../api/movePin";
import { pendingInRevisions } from "./moveTargets";
import { revisionRowText } from "./moveText";
import { PreviousRevisionSheet } from "./PreviousRevisionSheet";

export function RevisionRow({
	projectId,
	revisions,
	rooms,
	onMove,
}: {
	projectId: string;
	revisions: readonly Plan[];
	rooms: readonly Room[];
	onMove: (pin: MovablePin) => void;
}) {
	const [open, setOpen] = useState(false);
	const pending = pendingInRevisions(revisions);
	if (pending === 0) return null;
	return (
		<>
			<div className="flex min-h-(--tap-min) items-center gap-(--space-2) rounded-xl bg-muted px-(--space-3) text-sm text-muted-foreground">
				<Layers className="size-4 shrink-0" aria-hidden="true" />
				<span className="min-w-0 flex-1">{revisionRowText(pending)}</span>
				<button
					type="button"
					className="inline-flex min-h-(--tap-min) items-center px-(--space-2) font-medium text-primary"
					onClick={() => setOpen(true)}
				>
					Ver
				</button>
			</div>
			<PreviousRevisionSheet
				projectId={projectId}
				revisions={revisions}
				rooms={rooms}
				open={open}
				onOpenChange={setOpen}
				onMove={(pin) => {
					setOpen(false);
					onMove(pin);
				}}
			/>
		</>
	);
}
