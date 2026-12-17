import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/utils/initialsOf";
import { ROLE_NAMES } from "../TeamPage/teamText";
import {
	NOBODY,
	NOBODY_DETAIL,
	RESULTS_LABEL,
	SEARCH_FAILED,
	SEARCHING,
} from "./addPeopleText";
import type { PersonOption, SearchList } from "./usePeopleSearch";

function Note({ title, detail }: { title: string; detail?: string }) {
	return (
		<div className="grid gap-0.5 px-(--space-3) py-(--space-2)">
			<span className="text-sm font-medium">{title}</span>
			{detail && (
				<span className="text-sm text-muted-foreground">{detail}</span>
			)}
		</div>
	);
}

function PersonResult({
	id,
	option,
	hint,
	active,
	onPick,
}: {
	id: string;
	option: PersonOption;
	hint: string;
	active: boolean;
	onPick: () => void;
}) {
	const off = option.off !== undefined;
	return (
		// biome-ignore lint/a11y/useFocusableInteractive: the combobox keeps focus on the input and reaches options by aria-activedescendant
		// biome-ignore lint/a11y/useKeyWithClickEvents: the keys are handled by the input that owns the listbox
		<div
			id={id}
			role="option"
			aria-selected={active}
			aria-disabled={off || undefined}
			onClick={onPick}
			className={cn(
				"flex min-h-(--tap-min) items-center gap-(--space-3) px-(--space-3) py-(--space-1)",
				off
					? "cursor-not-allowed text-muted-foreground"
					: "cursor-pointer aria-selected:bg-accent",
			)}
		>
			<Avatar size="sm" aria-hidden="true" className={cn(off && "opacity-60")}>
				<AvatarFallback>{initialsOf(option.name)}</AvatarFallback>
			</Avatar>
			<span
				className={cn(
					"min-w-0 flex-1 text-base [overflow-wrap:anywhere]",
					!off && "font-medium",
				)}
			>
				{option.name}
			</span>
			<span className="shrink-0 text-sm text-muted-foreground">{hint}</span>
		</div>
	);
}

export function PeopleResults({
	listId,
	list,
	activeId,
	optionId,
	fixedRole,
	onPick,
}: {
	listId: string;
	list: Exclude<SearchList, { kind: "closed" }>;
	activeId: string | undefined;
	optionId: (option: PersonOption) => string;
	fixedRole: boolean;
	onPick: (option: PersonOption) => void;
}) {
	const frame = "rounded-lg bg-card py-(--space-1) shadow-(--ring-hairline)";
	if (list.kind !== "found") {
		return (
			<div role="status" className={frame}>
				{list.kind === "searching" && <Note title={SEARCHING} />}
				{list.kind === "failed" && <Note title={SEARCH_FAILED} />}
				{list.kind === "nobody" && (
					<Note title={NOBODY} detail={NOBODY_DETAIL} />
				)}
			</div>
		);
	}
	const hintOf = (option: PersonOption) =>
		option.off ??
		(option.role ? ROLE_NAMES[fixedRole ? "assistant" : option.role] : "");
	return (
		<div
			id={listId}
			role="listbox"
			aria-label={RESULTS_LABEL}
			onMouseDown={(event) => event.preventDefault()}
			className={cn("max-h-64 overflow-y-auto", frame)}
		>
			{list.options.map((option) => (
				<PersonResult
					key={option.userId}
					id={optionId(option)}
					option={option}
					hint={hintOf(option)}
					active={optionId(option) === activeId}
					onPick={() => onPick(option)}
				/>
			))}
		</div>
	);
}
