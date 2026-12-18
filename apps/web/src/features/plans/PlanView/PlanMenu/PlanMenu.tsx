import type { Plan, Room } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import {
	Ellipsis,
	FilePlus2,
	History,
	Lock,
	Pencil,
	Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSessionDraft } from "@/features/auth";
import {
	type MovablePin,
	PreviousRevisionSheet,
	pendingInRevisions,
	pendingText,
	REVISION_ITEM,
} from "@/features/pins";
import { projectQueryOptions } from "@/features/projects/api";
import { refetchUnlessJustRead } from "@/lib/api";
import { PlanUploadLink } from "../PlanUploadLink";
import { DeletePlanDialog } from "./DeletePlanDialog";
import { LOCKED_ITEM } from "./planMenuText";
import { RenamePlanDialog } from "./RenamePlanDialog";

function restoredRename(variables: unknown) {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("planId" in variables) || !("name" in variables)) return undefined;
	const { planId, name } = variables;
	if (typeof planId !== "string" || typeof name !== "string") return undefined;
	return { planId, name };
}

function useRole(projectId: string) {
	return useQuery({
		...projectQueryOptions(projectId),
		select: (project) => project.role,
		refetchOnMount: refetchUnlessJustRead,
	}).data;
}

export function PlanMenu({
	projectId,
	plan,
	pinCount,
	revisions,
	rooms,
	onMove,
}: {
	projectId: string;
	plan: Plan;
	pinCount: number | undefined;
	revisions: readonly Plan[];
	rooms: readonly Room[];
	onMove: (pin: MovablePin) => void;
}) {
	const trigger = useRef<HTMLButtonElement>(null);
	const restored = useSessionDraft("rename-plan", restoredRename);
	const [renaming, setRenaming] = useState<{ restoredName?: string } | null>(
		restored?.planId === plan.id ? { restoredName: restored.name } : null,
	);
	const [deleting, setDeleting] = useState(false);
	const [viewingRevision, setViewingRevision] = useState(false);
	const pendingBefore = pendingInRevisions(revisions);
	const role = useRole(projectId);
	const mayHavePins = pinCount === undefined || pinCount > 0;
	const lockedForRole = role === "assistant" && mayHavePins;
	const returnFocus = () => trigger.current;
	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						ref={trigger}
						type="button"
						variant="ghost"
						size="icon"
						className="pointer-events-auto -mr-1 size-(--tap-min) rounded-full"
						aria-label={`Ações da planta ${plan.name}`}
					>
						<Ellipsis aria-hidden="true" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className="min-w-72">
					<DropdownMenuItem asChild>
						<PlanUploadLink
							projectId={projectId}
							locationId={plan.locationId}
							disciplineId={plan.disciplineId}
						>
							<FilePlus2 aria-hidden="true" />
							Subir revisão
						</PlanUploadLink>
					</DropdownMenuItem>
					{pendingBefore > 0 && (
						<DropdownMenuItem
							className="whitespace-nowrap"
							onSelect={() => setViewingRevision(true)}
						>
							<History aria-hidden="true" />
							{REVISION_ITEM}
							<span className="ml-auto whitespace-nowrap text-sm text-muted-foreground tabular-nums">
								{pendingText(pendingBefore)}
							</span>
						</DropdownMenuItem>
					)}
					<DropdownMenuItem onSelect={() => setRenaming({})}>
						<Pencil aria-hidden="true" />
						Renomear
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					{lockedForRole ? (
						<DropdownMenuItem disabled>
							<Lock aria-hidden="true" />
							{LOCKED_ITEM}
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem
							variant="destructive"
							onSelect={() => setDeleting(true)}
						>
							<Trash2 aria-hidden="true" />
							Apagar planta
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			<PreviousRevisionSheet
				projectId={projectId}
				revisions={revisions}
				rooms={rooms}
				open={viewingRevision}
				onOpenChange={setViewingRevision}
				onMove={(pin) => {
					setViewingRevision(false);
					onMove(pin);
				}}
			/>
			{renaming && (
				<RenamePlanDialog
					projectId={projectId}
					plan={plan}
					restoredName={renaming.restoredName}
					onClose={() => setRenaming(null)}
					returnFocus={returnFocus}
				/>
			)}
			{deleting && (
				<DeletePlanDialog
					projectId={projectId}
					plan={plan}
					pinCount={pinCount}
					onClose={() => setDeleting(false)}
					onDeleted={() => setDeleting(false)}
					returnFocus={returnFocus}
				/>
			)}
		</>
	);
}
