import type { ProjectSummary } from "@bluprint/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { LoadFailure } from "@/components/LoadFailure";
import { BackLink, PageBand, PageMain } from "@/components/PageBand";
import { Skeleton } from "@/components/ui/skeleton";
import { firstLoadState } from "@/lib/firstLoadState";

export function ProjectLoadPage({
	query,
}: {
	query: UseQueryResult<ProjectSummary, unknown>;
}) {
	const state = firstLoadState(query);
	return (
		<>
			<PageBand>
				<BackLink to="/projects" activeOptions={{ exact: true }}>
					Obras
				</BackLink>
				{state === "loading" && (
					<div
						role="status"
						aria-label="Carregando obra"
						aria-busy="true"
						className="grid gap-(--space-2)"
					>
						<Skeleton className="h-7 w-[70%] md:h-9 md:w-90" />
					</div>
				)}
			</PageBand>
			<PageMain>
				{state === "loading" ? (
					<Skeleton className="h-64 w-full rounded-xl" />
				) : (
					<LoadFailure
						state={state}
						title="Não foi possível carregar a obra"
						onRetry={() => query.refetch()}
					/>
				)}
			</PageMain>
		</>
	);
}
