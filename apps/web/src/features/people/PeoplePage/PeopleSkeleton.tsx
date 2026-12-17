import { Skeleton } from "@/components/ui/skeleton";
import { LIST_CARD } from "../components/listCard";

export function PeopleSkeleton() {
	return (
		<div
			role="status"
			aria-label="Carregando pessoas"
			className="grid gap-(--space-5) md:gap-(--space-6)"
		>
			<Skeleton aria-hidden className="h-(--control-h) w-full md:max-w-90" />
			<Skeleton aria-hidden className="h-7 w-44" />
			<div aria-hidden className={LIST_CARD}>
				{[0, 1, 2].map((row) => (
					<div
						key={row}
						className="flex min-h-16 items-center gap-(--space-3) border-t border-border px-(--space-4) first:border-t-0"
					>
						<Skeleton className="size-9 rounded-full" />
						<div className="grid flex-1 gap-1.5">
							<Skeleton className="h-4 w-40" />
							<Skeleton className="h-3.5 w-28" />
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
