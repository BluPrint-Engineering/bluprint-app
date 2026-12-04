import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

export function RoomRow({
	name,
	meta,
	badge,
	action,
}: {
	name: string;
	meta?: string | undefined;
	badge?: string | undefined;
	action?: ReactNode;
}) {
	return (
		<li className="flex min-h-14 items-center gap-(--space-3) border-t border-border py-(--space-2) pr-(--space-2) pl-(--space-4) first:border-t-0">
			<span className="grid min-w-0 flex-1">
				<span className="text-base font-medium [overflow-wrap:anywhere]">
					{name}
				</span>
				{meta && <span className="text-sm text-muted-foreground">{meta}</span>}
			</span>
			{badge && <Badge variant="outline">{badge}</Badge>}
			{action}
		</li>
	);
}
