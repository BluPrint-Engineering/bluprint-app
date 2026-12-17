import { type DefaultRole, defaultRoleSchema } from "@bluprint/shared";
import { ChevronDown, Mail, X } from "lucide-react";
import { useId } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
	ALL_PROJECTS,
	INVITE_MARK,
	MailAvatar,
	ROLE_NAMES,
} from "@/features/invitations";
import { initialsOf } from "@/utils/initialsOf";
import { ALREADY_MEMBER, removeLabel, roleOfLabel } from "./addPeopleText";
import { type ChosenRow as Row, rolesOf, rowName } from "./chosenRows";
import { FormFieldError } from "./FormFieldError";

function RoleChoice({
	row,
	onRole,
}: {
	row: Row;
	onRole: (role: DefaultRole) => void;
}) {
	return (
		<ToggleGroup
			type="single"
			aria-label={roleOfLabel(rowName(row))}
			value={row.role}
			onValueChange={(value) => {
				const role = defaultRoleSchema.safeParse(value);
				if (role.success) onRole(role.data);
			}}
			className="w-full"
		>
			{rolesOf(row).map((role) => (
				<ToggleGroupItem key={role} value={role} className="flex-1">
					{ROLE_NAMES[role]}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

function RoleLine({
	row,
	fixedRole,
	open,
	disabled,
	onOpen,
}: {
	row: Row;
	fixedRole: boolean;
	open: boolean;
	disabled: boolean;
	onOpen: () => void;
}) {
	const role = ROLE_NAMES[row.role];
	return (
		<span className="flex flex-wrap items-center gap-x-(--space-2) gap-y-(--space-1)">
			{fixedRole ? (
				<span className="text-sm text-muted-foreground">{role}</span>
			) : (
				<Button
					type="button"
					variant="outline"
					aria-expanded={open}
					aria-label={`${roleOfLabel(rowName(row))}: ${role}`}
					disabled={disabled}
					onClick={onOpen}
					className="rounded-full"
				>
					{role}
					<ChevronDown aria-hidden="true" />
				</Button>
			)}
			{row.kind === "invite" && (
				<Badge variant="outline">
					<Mail aria-hidden="true" />
					{INVITE_MARK}
				</Badge>
			)}
			{row.role === "admin" && (
				<span className="text-sm text-muted-foreground">{ALL_PROJECTS}</span>
			)}
		</span>
	);
}

export function ChosenRow({
	row,
	fixedRole,
	alreadyMember,
	open,
	disabled,
	onOpen,
	onRole,
	onRemove,
}: {
	row: Row;
	fixedRole: boolean;
	alreadyMember: boolean;
	open: boolean;
	disabled: boolean;
	onOpen: () => void;
	onRole: (role: DefaultRole) => void;
	onRemove: () => void;
}) {
	const noteId = useId();
	const name = rowName(row);
	return (
		<li
			aria-describedby={alreadyMember ? noteId : undefined}
			className="grid gap-(--space-2) border-t border-border py-(--space-2) pr-(--space-1) pl-(--space-3) first:border-t-0"
		>
			<div className="flex items-center gap-(--space-3)">
				{row.kind === "member" ? (
					<Avatar aria-hidden="true">
						<AvatarFallback>{initialsOf(row.name)}</AvatarFallback>
					</Avatar>
				) : (
					<MailAvatar />
				)}
				<div className="grid min-w-0 flex-1 justify-items-start gap-0.5">
					<span className="text-base font-medium [overflow-wrap:anywhere]">
						{name}
					</span>
					<RoleLine
						row={row}
						fixedRole={fixedRole}
						open={open}
						disabled={disabled}
						onOpen={onOpen}
					/>
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label={removeLabel(name)}
					disabled={disabled}
					onClick={onRemove}
				>
					<X className="size-4.5" aria-hidden="true" />
				</Button>
			</div>
			{alreadyMember && (
				<FormFieldError id={noteId}>{ALREADY_MEMBER}</FormFieldError>
			)}
			{open && !fixedRole && <RoleChoice row={row} onRole={onRole} />}
		</li>
	);
}
