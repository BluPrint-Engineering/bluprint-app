import { effectiveRoleSchema } from "@bluprint/shared";
import { Ellipsis, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
import { initialsOf } from "@/utils/initialsOf";
import type { TeamPerson } from "./teamPeople";
import { ADMIN_LINE, actionsLabel, REMOVE, ROLE_NAMES, YOU } from "./teamText";
import type { RowActions } from "./useTeamActions";

function RowMenu({ actions }: { actions: RowActions }) {
	const { member } = actions;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label={actionsLabel(member.name)}
				>
					<Ellipsis className="size-5" aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-58">
				{actions.changesRole && (
					<>
						<DropdownMenuRadioGroup
							value={member.role}
							onValueChange={(value) =>
								actions.onRole(effectiveRoleSchema.parse(value))
							}
						>
							{effectiveRoleSchema.options.map((role) => (
								<DropdownMenuRadioItem key={role} value={role}>
									{ROLE_NAMES[role]}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>
						<DropdownMenuSeparator />
					</>
				)}
				<DropdownMenuItem variant="destructive" onSelect={actions.onRemove}>
					<Trash2 className="size-4.5" aria-hidden="true" />
					{REMOVE}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export function TeamRow({
	person,
	you,
	actions,
}: {
	person: TeamPerson;
	you: boolean;
	actions: RowActions | undefined;
}) {
	return (
		<li className="flex min-h-16 items-center gap-(--space-3) border-t border-border py-(--space-2) pr-(--space-2) pl-(--space-4) first:border-t-0">
			<Avatar aria-hidden="true">
				<AvatarFallback>{initialsOf(person.name)}</AvatarFallback>
			</Avatar>
			<div className="grid min-h-(--tap-min) min-w-0 flex-1 content-center gap-0.5">
				<span className="flex min-w-0 items-center gap-(--space-2)">
					<span className="truncate text-base font-medium">{person.name}</span>
					{you && <Badge variant="outline">{YOU}</Badge>}
				</span>
				<span className="truncate text-sm text-muted-foreground">
					{person.role === "admin" ? ADMIN_LINE : ROLE_NAMES[person.role]}
				</span>
			</div>
			{actions && <RowMenu actions={actions} />}
		</li>
	);
}
