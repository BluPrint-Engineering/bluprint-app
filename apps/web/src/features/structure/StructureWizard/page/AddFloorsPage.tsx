import type { ProjectSummary, Structure, TypologyList } from "@bluprint/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { LockLine } from "@/components/LockLine";
import { BackLink, PageBand, PageMain } from "@/components/PageBand";
import { Skeleton } from "@/components/ui/skeleton";
import { firstLoadState } from "@/lib/firstLoadState";
import { STRUCTURE_LOCKED } from "../../lockedText";
import { extendedDraft } from "../draft/wizardDraftStart";
import { StructureWizard } from "../StructureWizard";
import { DeliveredBlock, H1 } from "./pageParts";

export function AddFloorsPage({
	project,
	towerId,
	queries: [structure, typologies],
	onReopen,
}: {
	project: ProjectSummary;
	towerId: string;
	onReopen: () => void;
	queries: [
		UseQueryResult<Structure, unknown>,
		UseQueryResult<TypologyList, unknown>,
	];
}) {
	const delivered = project.status === "delivered";
	const [tourSlot, setTourSlot] = useState<HTMLElement | null>(null);
	const tower = structure.data?.towers.find(({ id }) => id === towerId);
	const named = (structure.data?.towers.length ?? 0) > 1;

	if (structure.data && typologies.data && tower) {
		return (
			<>
				<PageBand
					back={
						named ? (
							<BackLink
								to="/projects/$projectId/locations/$locationId"
								params={{ projectId: project.id, locationId: tower.id }}
							>
								{tower.name}
							</BackLink>
						) : (
							<BackLink
								to="/projects/$projectId"
								params={{ projectId: project.id }}
								activeOptions={{ exact: true }}
							>
								{project.name}
							</BackLink>
						)
					}
					corner={<div ref={setTourSlot} />}
				>
					<h1 className={H1}>
						{named ? `Adicionar andares à ${tower.name}` : "Adicionar andares"}
					</h1>
					{delivered && <LockLine>{STRUCTURE_LOCKED}</LockLine>}
				</PageBand>
				<PageMain>
					{delivered ? (
						<DeliveredBlock projectId={project.id} />
					) : (
						<StructureWizard
							project={project}
							tower={tower}
							named={named}
							tourSlot={tourSlot}
							start={extendedDraft(tower, typologies.data.typologies)}
							onReopen={onReopen}
						/>
					)}
				</PageMain>
			</>
		);
	}

	const waiting = [structure, typologies].filter(({ data }) => !data);
	const failed = waiting.find((query) => firstLoadState(query) === "failed");
	const offline = waiting.some((query) => firstLoadState(query) === "offline");
	return (
		<>
			<PageBand>
				<BackLink
					to="/projects/$projectId"
					params={{ projectId: project.id }}
					activeOptions={{ exact: true }}
				>
					{project.name}
				</BackLink>
				{!failed && !offline && (
					<div
						role="status"
						aria-label="Carregando torre"
						aria-busy="true"
						className="grid gap-(--space-2)"
					>
						<Skeleton className="h-7 w-[70%] md:h-9 md:w-90" />
					</div>
				)}
			</PageBand>
			<PageMain>
				{failed || offline ? (
					<LoadFailure
						state={failed ? "failed" : "offline"}
						title="Não foi possível carregar a torre"
						onRetry={() => {
							for (const query of waiting) void query.refetch();
						}}
					/>
				) : (
					<Skeleton className="h-64 w-full rounded-xl" />
				)}
			</PageMain>
		</>
	);
}
