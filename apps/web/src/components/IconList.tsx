import type { LucideIcon } from "lucide-react";

export type IconLine = { Icon: LucideIcon; text: string };

export function IconList({ lines }: { lines: readonly IconLine[] }) {
	return (
		<ul className="grid gap-(--space-3)">
			{lines.map(({ Icon, text }) => (
				<li
					key={text}
					className="grid grid-cols-[18px_minmax(0,1fr)] items-start gap-(--space-3)"
				>
					<Icon className="mt-px size-4.5 text-muted-foreground" aria-hidden />
					<span className="text-pretty">{text}</span>
				</li>
			))}
		</ul>
	);
}
