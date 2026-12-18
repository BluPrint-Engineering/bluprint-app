import { CircleHelp } from "lucide-react";
import { Collapsible } from "radix-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { TextLines } from "@/components/TextLines";
import { cn } from "@/lib/utils";

const openTips: (HTMLElement | null)[] = [];

function isTextEntry(element: Element | null) {
	return (
		element instanceof HTMLElement &&
		(element.isContentEditable ||
			element instanceof HTMLInputElement ||
			element instanceof HTMLTextAreaElement ||
			element instanceof HTMLSelectElement)
	);
}

export function HelpTip({
	section,
	title,
	aside,
	className,
	tour,
	children,
}: {
	section: string;
	title: ReactNode;
	aside?: ReactNode;
	className?: string;
	tour?: string | undefined;
	children: ReactNode;
}) {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!open) return;
		const own = trigger.current;
		openTips.push(own);
		function closeOnEscape(event: KeyboardEvent) {
			if (event.defaultPrevented || event.key !== "Escape") return;
			const focus = document.activeElement;
			if (isTextEntry(focus)) return;
			const inside = focus instanceof Node && root.current?.contains(focus);
			if (!inside && focus !== document.body && focus !== null) return;
			if (!inside && openTips.at(-1) !== own) return;
			setOpen(false);
			own?.focus();
		}
		document.addEventListener("keydown", closeOnEscape);
		return () => {
			document.removeEventListener("keydown", closeOnEscape);
			const at = openTips.indexOf(own);
			if (at >= 0) openTips.splice(at, 1);
		};
	}, [open]);

	return (
		<Collapsible.Root
			ref={root}
			open={open}
			onOpenChange={setOpen}
			className={cn("grid gap-(--space-2)", className)}
		>
			<div className="flex items-center gap-(--space-1)">
				{title}
				<Collapsible.Trigger
					ref={trigger}
					type="button"
					aria-label={`Ajuda: ${section}`}
					className={cn(
						"group/help relative -my-2.5 -mr-2 -ml-1.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full outline-none",
						open
							? "text-primary"
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					<span
						data-tour={tour}
						className={cn(
							"grid size-7 place-items-center rounded-full transition-[background-color,transform] duration-(--duration-fast) ease-(--ease-standard) group-focus-visible/help:ring-[3px] group-focus-visible/help:ring-ring/35",
							!open &&
								"group-hover/help:bg-muted group-active/help:translate-y-px group-active/help:bg-border",
						)}
					>
						<CircleHelp className="size-4.5" aria-hidden />
					</span>
				</Collapsible.Trigger>
				{aside && <div className="ml-auto shrink-0">{aside}</div>}
			</div>
			<Collapsible.Content
				className={cn(
					"group/panel overflow-hidden",
					"motion-safe:data-[state=open]:animate-collapsible-down motion-safe:data-[state=closed]:animate-collapsible-up",
					"motion-safe:data-[state=open]:animation-duration-180 motion-safe:data-[state=closed]:animation-duration-120",
					"motion-safe:[--tw-ease:var(--ease-standard)]",
				)}
			>
				<div
					className={cn(
						"grid gap-(--space-2) rounded-lg border bg-muted p-(--space-3) text-sm text-pretty",
						"motion-safe:group-data-[state=open]/panel:animate-in motion-safe:group-data-[state=open]/panel:fade-in-0 motion-safe:group-data-[state=open]/panel:slide-in-from-top-1",
						"motion-safe:group-data-[state=closed]/panel:animate-out motion-safe:group-data-[state=closed]/panel:fade-out-0 motion-safe:group-data-[state=closed]/panel:slide-out-to-top-1",
						"motion-safe:group-data-[state=open]/panel:animation-duration-180 motion-safe:group-data-[state=closed]/panel:animation-duration-120",
						"motion-safe:[--tw-ease:var(--ease-standard)]",
					)}
				>
					<TextLines>{children}</TextLines>
				</div>
			</Collapsible.Content>
		</Collapsible.Root>
	);
}
