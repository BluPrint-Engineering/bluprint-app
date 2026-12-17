import type { Plan } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Ellipsis, FilePlus2, Lock, Pencil, Trash2 } from "lucide-react";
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
import { projectQueryOptions } from "@/features/projects/api";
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
	}).data;
}

export function PlanMenu({
	projectId,
	plan,
	pinCount,
}: {
	projectId: string;
	plan: Plan;
	pinCount: number | undefined;
}) {
	const trigger = useRef<HTMLButtonElement>(null);
	const restored = useSessionDraft("rename-plan", restoredRename);
	// The restored name belongs to the first opening only; a later one shows the saved name.
	const [renaming, setRenaming] = useState<{ restoredName?: string } | null>(
		restored?.planId === plan.id ? { restoredName: restored.name } : null,
	);
	const [deleting, setDeleting] = useState(false);
	const role = useRole(projectId);
	// A plan whose pins are still being counted is treated as having some.
	const lockedForRole =
		role === "assistant" && (pinCount === undefined || pinCount > 0);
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
						className="pointer-events-auto -mr-2 size-(--tap-min)"
						aria-label={`Ações da planta ${plan.name}`}
					>
						<Ellipsis aria-hidden="true" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start">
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
