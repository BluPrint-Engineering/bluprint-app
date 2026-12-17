import {
	type EffectiveRole,
	effectiveRoles,
	type PersonProject,
} from "@bluprint/shared";
import { Building, Ellipsis, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABELS } from "../../peopleText";

function ProjectMenu({
	label,
	role,
	onRole,
	onRemove,
}: {
	label: string;
	role: EffectiveRole;
	onRole: (role: EffectiveRole) => void;
	onRemove: () => void;
}) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button type="button" variant="ghost" size="icon" aria-label={label}>
					<Ellipsis className="size-5" aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-58" aria-label={label}>
				<DropdownMenuRadioGroup value={role}>
					{effectiveRoles.map((each) => (
						<DropdownMenuRadioItem
							key={each}
							value={each}
							onSelect={() => onRole(each)}
						>
							{ROLE_LABELS[each]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
				<DropdownMenuSeparator />
				<DropdownMenuItem variant="destructive" onSelect={onRemove}>
					<Trash2 className="size-4.5" aria-hidden="true" />
					Remover da obra
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export function ProjectRow({
	personName,
	project,
	onRole,
	onRemove,
}: {
	personName: string;
	project: PersonProject;
	onRole: (role: EffectiveRole) => void;
	onRemove: () => void;
}) {
	const delivered = project.status === "delivered";
	const meta = delivered
		? `${ROLE_LABELS[project.role]} · Entregue`
		: ROLE_LABELS[project.role];
	return (
		<li className="flex min-h-16 items-center gap-(--space-3) border-t border-border py-(--space-2) pr-(--space-2) pl-(--space-4) first:border-t-0">
			<span
				aria-hidden="true"
				className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
			>
				<Building className="size-4.5" />
			</span>
			<span className="grid min-w-0 flex-1 gap-0.5">
				<span className="text-base font-medium [overflow-wrap:anywhere]">
					{project.name}
				</span>
				<span className="text-sm text-muted-foreground">{meta}</span>
			</span>
			{!delivered && (
				<ProjectMenu
					label={`Ações de ${personName} em ${project.name}`}
					role={project.role}
					onRole={onRole}
					onRemove={onRemove}
				/>
			)}
		</li>
	);
}
