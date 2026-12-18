import { PersonAvatar } from "@/components/PersonAvatar";
import { MailAvatar } from "@/features/invitations";
import { cn } from "@/lib/utils";
import { ROLE_NAMES } from "../TeamPage/teamText";
import {
	inviteOptionText,
	NOBODY,
	NOBODY_DETAIL,
	PARTIAL_EMAIL,
	RESULTS_LABEL,
	SEARCH_FAILED,
	SEARCH_FAILED_DETAIL,
	SEARCHING,
} from "./addPeopleText";
import type { PersonOption, SearchList } from "./usePeopleSearch";

function Note({
	title,
	detail,
	plain = false,
}: {
	title: string;
	detail?: string;
	plain?: boolean;
}) {
	return (
		<div className="grid gap-0.5 px-(--space-3) py-(--space-2)">
			<span
				className={cn(
					"text-sm",
					plain ? "text-muted-foreground" : "font-medium",
				)}
			>
				{title}
			</span>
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
			<PersonAvatar
				name={option.name}
				image={option.image}
				size="sm"
				loading="lazy"
				className={cn(off && "opacity-60")}
			/>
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

function InviteResult({
	id,
	email,
	active,
	onPick,
}: {
	id: string;
	email: string;
	active: boolean;
	onPick: () => void;
}) {
	return (
		// biome-ignore lint/a11y/useFocusableInteractive: the combobox keeps focus on the input and reaches options by aria-activedescendant
		// biome-ignore lint/a11y/useKeyWithClickEvents: the keys are handled by the input that owns the listbox
		<div
			id={id}
			role="option"
			aria-selected={active}
			onClick={onPick}
			className="flex min-h-(--tap-min) cursor-pointer items-center gap-(--space-3) px-(--space-3) py-(--space-1) aria-selected:bg-accent"
		>
			<MailAvatar size="sm" />
			<span className="min-w-0 flex-1 text-base font-medium [overflow-wrap:anywhere]">
				{inviteOptionText(email)}
			</span>
		</div>
	);
}

const FRAME = "rounded-lg bg-card py-(--space-1) shadow-(--ring-hairline)";

function Listbox({
	listId,
	children,
}: {
	listId: string;
	children: React.ReactNode;
}) {
	return (
		<div
			id={listId}
			role="listbox"
			aria-label={RESULTS_LABEL}
			onMouseDown={(event) => event.preventDefault()}
			className={cn("max-h-64 overflow-y-auto", FRAME)}
		>
			{children}
		</div>
	);
}

export function PeopleResults({
	listId,
	list,
	activeId,
	inviteId,
	optionId,
	fixedRole,
	onPick,
	onInvite,
}: {
	listId: string;
	list: Exclude<SearchList, { kind: "closed" }>;
	activeId: string | undefined;
	inviteId: string;
	optionId: (option: PersonOption) => string;
	fixedRole: boolean;
	onPick: (option: PersonOption) => void;
	onInvite: (email: string) => void;
}) {
	if (list.kind === "invite") {
		return (
			<Listbox listId={listId}>
				<InviteResult
					id={inviteId}
					email={list.email}
					active={activeId === inviteId}
					onPick={() => onInvite(list.email)}
				/>
			</Listbox>
		);
	}
	if (list.kind !== "found") {
		return (
			<div role="status" className={FRAME}>
				{list.kind === "searching" && <Note title={SEARCHING} />}
				{list.kind === "failed" && (
					<Note title={SEARCH_FAILED} detail={SEARCH_FAILED_DETAIL} />
				)}
				{list.kind === "nobody" && (
					<Note title={NOBODY} detail={NOBODY_DETAIL} />
				)}
				{list.kind === "partial" && <Note title={PARTIAL_EMAIL} plain />}
			</div>
		);
	}
	const hintOf = (option: PersonOption) =>
		option.off ??
		(option.role ? ROLE_NAMES[fixedRole ? "assistant" : option.role] : "");
	return (
		<Listbox listId={listId}>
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
		</Listbox>
	);
}
