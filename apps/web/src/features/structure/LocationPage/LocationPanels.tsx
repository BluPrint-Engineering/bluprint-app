import type { LocationDetail } from "@bluprint/shared";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { PageMain } from "@/components/PageBand";
import { PlanView } from "@/features/plans";
import { cn } from "@/lib/utils";
import { LocationTabs } from "./LocationTabs";
import type { LocationSearch } from "./origin";
import { PendingByDiscipline } from "./PendingByDiscipline";

export function LocationPanels({
	projectId,
	location,
	search,
	canUpload,
	children,
}: {
	projectId: string;
	location: LocationDetail;
	search: LocationSearch;
	canUpload: boolean;
	children: ReactNode;
}) {
	const navigate = useNavigate({
		from: "/projects/$projectId/locations/$locationId",
	});
	if (location.type === "tower") return <PageMain>{children}</PageMain>;
	const tab = search.tab ?? (location.type === "floor" ? "local" : "plan");
	const showPlan = tab === "plan";

	function updateSearch(searchPart: LocationSearch) {
		void navigate({
			search: (prev) => ({ ...prev, ...searchPart }),
			resetScroll: false,
		});
	}

	return (
		<PageMain>
			<div
				className={cn(
					"grid gap-(--space-3)",
					showPlan &&
						"lg:grid-cols-[minmax(0,1fr)_auto_440px] lg:grid-rows-[auto_1fr] lg:gap-x-(--space-6)",
				)}
			>
				<div
					className={cn(
						"lg:row-start-1 lg:justify-self-end",
						showPlan && "lg:col-start-2",
					)}
				>
					<LocationTabs
						tab={tab}
						onChange={(next) => updateSearch({ tab: next })}
					/>
				</div>
				{showPlan ? (
					<PlanView
						projectId={projectId}
						location={location}
						planId={search.plan}
						canUpload={canUpload}
						onSelect={(plan) => updateSearch({ plan })}
					/>
				) : (
					<div className="grid gap-(--space-6)">
						<PendingByDiscipline projectId={projectId} location={location} />
						{children}
					</div>
				)}
			</div>
		</PageMain>
	);
}
