import { type EffectiveRole, effectiveRoleSchema } from "@bluprint/shared";
import { ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { initialsOf } from "@/utils/initialsOf";
import type { ChosenPerson } from "../api";
import { ROLE_NAMES } from "../TeamPage/teamText";
import { CHOSEN_LABEL, removeLabel, roleOfLabel } from "./addPeopleText";

function RoleChoice({
	person,
	onRole,
}: {
	person: ChosenPerson;
	onRole: (role: EffectiveRole) => void;
}) {
	return (
		<ToggleGroup
			type="single"
			aria-label={roleOfLabel(person.name)}
			value={person.role}
			onValueChange={(value) => {
				const role = effectiveRoleSchema.safeParse(value);
				if (role.success) onRole(role.data);
			}}
			className="w-full"
		>
			{effectiveRoleSchema.options.map((role) => (
				<ToggleGroupItem key={role} value={role} className="flex-1">
					{ROLE_NAMES[role]}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

function ChosenRow({
	person,
	fixedRole,
	open,
	disabled,
	onOpen,
	onRole,
	onRemove,
}: {
	person: ChosenPerson;
	fixedRole: boolean;
	open: boolean;
	disabled: boolean;
	onOpen: () => void;
	onRole: (role: EffectiveRole) => void;
	onRemove: () => void;
}) {
	const role = ROLE_NAMES[person.role];
	return (
		<li className="grid gap-(--space-2) border-t border-border py-(--space-2) pr-(--space-1) pl-(--space-3) first:border-t-0">
			<div className="flex items-center gap-(--space-3)">
				<Avatar aria-hidden="true">
					<AvatarFallback>{initialsOf(person.name)}</AvatarFallback>
				</Avatar>
				<div className="grid min-w-0 flex-1 justify-items-start gap-0.5">
					<span className="text-base font-medium [overflow-wrap:anywhere]">
						{person.name}
					</span>
					{fixedRole ? (
						<span className="text-sm text-muted-foreground">{role}</span>
					) : (
						<Button
							type="button"
							variant="outline"
							aria-expanded={open}
							aria-label={`${roleOfLabel(person.name)}: ${role}`}
							disabled={disabled}
							onClick={onOpen}
							className="rounded-full"
						>
							{role}
							<ChevronDown aria-hidden="true" />
						</Button>
					)}
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label={removeLabel(person.name)}
					disabled={disabled}
					onClick={onRemove}
				>
					<X className="size-4.5" aria-hidden="true" />
				</Button>
			</div>
			{open && !fixedRole && <RoleChoice person={person} onRole={onRole} />}
		</li>
	);
}

export function ChosenPeople({
	people,
	fixedRole,
	disabled,
	onRole,
	onRemove,
}: {
	people: readonly ChosenPerson[];
	fixedRole: boolean;
	disabled: boolean;
	onRole: (userId: string, role: EffectiveRole) => void;
	onRemove: (userId: string) => void;
}) {
	const [open, setOpen] = useState<string>();
	if (people.length === 0) return null;
	return (
		<ul
			aria-label={CHOSEN_LABEL}
			className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)"
		>
			{people.map((person) => (
				<ChosenRow
					key={person.userId}
					person={person}
					fixedRole={fixedRole}
					open={open === person.userId && !disabled}
					disabled={disabled}
					onOpen={() =>
						setOpen(open === person.userId ? undefined : person.userId)
					}
					onRole={(role) => {
						onRole(person.userId, role);
						setOpen(undefined);
					}}
					onRemove={() => onRemove(person.userId)}
				/>
			))}
		</ul>
	);
}
