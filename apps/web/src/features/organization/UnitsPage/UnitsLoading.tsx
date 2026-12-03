import type { UseQueryResult } from "@tanstack/react-query";
import { LoadFailure } from "@/components/LoadFailure";
import { firstLoadState } from "@/lib/firstLoadState";
import { ReservationListSkeleton } from "./ReservationList";
import { UnitFigures } from "./UnitFigures";
import { Frame } from "./UnitsFrame";

export function UnitsLoading({
	reservations,
	units,
	desktop,
}: {
	reservations: UseQueryResult;
	units: UseQueryResult;
	desktop: boolean;
}) {
	const missing = [reservations, units].filter((query) => !query.data);
	const retry = () => {
		for (const query of missing) void query.refetch();
	};
	const failed = missing.find((query) => query.isError && !query.isFetching);
	const state = firstLoadState({
		...(failed ?? (reservations.data ? units : reservations)),
		refetch: retry,
	});
	return (
		<Frame>
			{state === "loading" ? (
				<>
					<UnitFigures contracted={undefined} totals={undefined} />
					<ReservationListSkeleton desktop={desktop} />
				</>
			) : (
				<LoadFailure
					state={state}
					title="Não foi possível carregar as unidades"
					onRetry={retry}
				/>
			)}
		</Frame>
	);
}
