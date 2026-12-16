import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { Mark } from "./selection";

const CELL =
	"flex min-h-(--tap-min) min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 text-sm has-focus-visible:shadow-(--shadow-focus) md:px-(--space-2)";

const CHECKED = {
	all: true,
	some: "indeterminate",
	none: false,
} as const;

export function UnitBox({
	name,
	marked,
	onToggle,
}: {
	name: string;
	marked: boolean;
	onToggle: () => void;
}) {
	const id = useId();
	return (
		<label
			htmlFor={id}
			className={cn(
				CELL,
				"border font-mono font-medium",
				marked
					? "border-primary bg-accent"
					: "border-input bg-card hover:bg-muted",
			)}
		>
			<Checkbox
				id={id}
				checked={marked}
				aria-label={`Unidade ${name}`}
				onCheckedChange={onToggle}
			/>
			<span className="min-w-0 text-center break-words">{name}</span>
		</label>
	);
}

export function GroupToggle({
	label,
	text,
	mark,
	mono = false,
	onToggle,
	className,
}: {
	label: string;
	text: string;
	mark: Mark;
	mono?: boolean;
	onToggle: () => void;
	className?: string;
}) {
	const id = useId();
	return (
		<label
			htmlFor={id}
			className={cn(
				CELL,
				"border border-transparent text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground md:text-sm",
				mark !== "none" && "border-primary text-foreground",
				mono && "font-mono",
				className,
			)}
		>
			<Checkbox
				id={id}
				checked={CHECKED[mark]}
				aria-label={label}
				onCheckedChange={onToggle}
			/>
			<span className="line-clamp-2 min-w-0 break-words">{text}</span>
		</label>
	);
}
