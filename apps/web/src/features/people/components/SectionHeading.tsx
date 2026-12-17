import type { ReactNode } from "react";
import { HelpTip } from "@/components/HelpTip";

export function SectionHeading({
	id,
	title,
	count,
	help,
}: {
	id: string;
	title: string;
	count?: { value: number; label: string } | undefined;
	help?: ReactNode;
}) {
	const heading = (
		<div className="flex min-h-8 items-baseline gap-(--space-2)">
			<h2 id={id} className="text-lg font-semibold tracking-tight">
				{title}
			</h2>
			{count && (
				<span className="text-base text-muted-foreground tabular-nums">
					<span aria-hidden="true">{count.value}</span>
					<span className="sr-only">{count.label}</span>
				</span>
			)}
		</div>
	);
	if (!help) return heading;
	return (
		<HelpTip section={title} title={heading}>
			{help}
		</HelpTip>
	);
}
