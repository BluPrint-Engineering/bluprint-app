import type { ReactNode } from "react";
import { PageBand } from "@/components/PageBand";
import { Skeleton } from "@/components/ui/skeleton";

export function PeopleBand({
	back,
	title,
	meta,
}: {
	back: ReactNode;
	title: string | null | undefined;
	meta: string | null | undefined;
}) {
	return (
		<PageBand back={back}>
			<div className="grid min-w-0 gap-(--space-2)">
				{title === undefined && <Skeleton className="h-9 w-56 md:h-10" />}
				{title && (
					<h1 className="text-[1.75rem] leading-[1.15] font-semibold tracking-tight text-balance [overflow-wrap:anywhere] md:text-4xl">
						{title}
					</h1>
				)}
				{meta === undefined && <Skeleton className="h-5 w-40" />}
				{meta && (
					<p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
						{meta}
					</p>
				)}
			</div>
		</PageBand>
	);
}
