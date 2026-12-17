import type { LucideIcon } from "lucide-react";
import type * as React from "react";

export function AuthStateBlock({
	icon: Icon,
	title,
	children,
	action,
}: {
	icon: LucideIcon;
	title: string;
	children: React.ReactNode;
	action: React.ReactNode;
}) {
	return (
		<div
			role="status"
			className="grid justify-items-center gap-(--space-4) py-(--space-10) text-center"
		>
			<span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
				<Icon className="size-6.5" aria-hidden="true" />
			</span>
			<div className="grid gap-(--space-1)">
				<h1 className="text-xl font-semibold text-balance">{title}</h1>
				<p className="text-sm text-pretty text-muted-foreground">{children}</p>
			</div>
			<div className="grid w-full">{action}</div>
		</div>
	);
}
