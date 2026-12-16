import type { Contractor, Discipline } from "@bluprint/shared";
import { Archive, ArchiveRestore, Ellipsis, Pencil } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { actionsLabel, pendingText } from "./contractorsText";

export interface RowActions {
	onEdit: (entry: "row" | "menu") => void;
	onDeactivate: () => void;
	onReactivate: () => void;
	rowRef: Ref<HTMLButtonElement>;
	menuRef: Ref<HTMLButtonElement>;
}

function Meta({
	contractor,
	disciplines,
}: {
	contractor: Contractor;
	disciplines: readonly Discipline[];
}) {
	const served = disciplines.filter(({ id }) =>
		contractor.disciplineIds.includes(id),
	);
	return (
		<span className="flex flex-wrap items-center gap-x-(--space-2) gap-y-0.5 text-sm text-muted-foreground">
			{served.length === 0 && <span>Sem disciplina</span>}
			{served.map((discipline) => (
				<span key={discipline.id} className="inline-flex items-center gap-1.5">
					<span
						aria-hidden="true"
						className="size-2 shrink-0 rounded-full"
						style={{ backgroundColor: discipline.color ?? undefined }}
					/>
					{discipline.name}
				</span>
			))}
			<span aria-hidden="true">·</span>
			<span>{pendingText(contractor.pendingPins)}</span>
		</span>
	);
}

function Menu({
	contractor,
	actions,
}: {
	contractor: Contractor;
	actions: RowActions;
}) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					ref={actions.menuRef}
					type="button"
					variant="ghost"
					size="icon"
					aria-label={actionsLabel(contractor.name)}
				>
					<Ellipsis className="size-5" aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-60">
				<DropdownMenuItem onSelect={() => actions.onEdit("menu")}>
					<Pencil className="size-4.5" aria-hidden="true" />
					Editar
				</DropdownMenuItem>
				{contractor.active ? (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={actions.onDeactivate}>
							<Archive className="size-4.5" aria-hidden="true" />
							Desativar
						</DropdownMenuItem>
					</>
				) : (
					<DropdownMenuItem onSelect={actions.onReactivate}>
						<ArchiveRestore className="size-4.5" aria-hidden="true" />
						Reativar
					</DropdownMenuItem>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export function ContractorRow({
	contractor,
	disciplines,
	actions,
}: {
	contractor: Contractor;
	disciplines: readonly Discipline[];
	actions?: RowActions | undefined;
}) {
	const text = (
		<>
			<span
				className={cn(
					"text-base font-medium [overflow-wrap:anywhere]",
					!contractor.active && "text-muted-foreground",
				)}
			>
				{contractor.name}
			</span>
			<Meta contractor={contractor} disciplines={disciplines} />
		</>
	);
	const textBox =
		"grid min-w-0 flex-1 content-center gap-0.5 py-(--space-2) pl-(--space-4)";

	return (
		<li className="flex min-h-16 items-stretch gap-(--space-2) border-t border-border pr-(--space-2) first:border-t-0">
			{actions ? (
				<>
					<button
						ref={actions.rowRef}
						type="button"
						onClick={() => actions.onEdit("row")}
						className={cn(
							textBox,
							"text-left outline-none hover:bg-muted focus-visible:shadow-[inset_0_0_0_2px_var(--ring)]",
						)}
					>
						{text}
					</button>
					<span className="flex items-center">
						<Menu contractor={contractor} actions={actions} />
					</span>
				</>
			) : (
				<div className={cn(textBox, "pr-(--space-2)")}>{text}</div>
			)}
		</li>
	);
}
