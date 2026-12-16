import { cn } from "@/lib/utils";

const CELL =
	"flex min-h-(--tap-min) min-w-0 items-center justify-center rounded-md px-1.5 text-sm outline-none focus-visible:shadow-(--shadow-focus) md:px-(--space-2)";

const PRESSED = "border-2 border-primary bg-accent text-foreground";

export function UnitBox({
	name,
	marked,
	onToggle,
}: {
	name: string;
	marked: boolean;
	onToggle: () => void;
}) {
	return (
		<button
			type="button"
			aria-pressed={marked}
			aria-label={`Unidade ${name}`}
			onClick={onToggle}
			className={cn(
				CELL,
				"font-mono font-medium",
				marked ? PRESSED : "border border-input bg-card hover:bg-muted",
			)}
		>
			<span className="min-w-0 text-center break-words">{name}</span>
		</button>
	);
}

export function GroupToggle({
	label,
	text,
	marked,
	mono = false,
	dashed = false,
	onToggle,
}: {
	label: string;
	text: string;
	marked: boolean;
	mono?: boolean;
	dashed?: boolean;
	onToggle: () => void;
}) {
	return (
		<button
			type="button"
			aria-pressed={marked}
			aria-label={label}
			onClick={onToggle}
			className={cn(
				CELL,
				"text-xs font-semibold md:text-sm",
				dashed
					? cn(
							"border",
							marked
								? PRESSED
								: "border-dashed border-input text-muted-foreground hover:bg-muted",
						)
					: cn(
							"px-0 md:px-0",
							marked
								? "bg-accent text-foreground"
								: "text-muted-foreground hover:bg-muted hover:text-foreground",
						),
				mono && "font-mono",
			)}
		>
			<span className="line-clamp-2 min-w-0 break-words">{text}</span>
		</button>
	);
}
