import type { ProjectSummary, StructureTower } from "@bluprint/shared";
import { ListPlus, Upload } from "lucide-react";
import type { ReactNode } from "react";
import { LockLine } from "@/components/LockLine";
import { BackLink, PageBand } from "@/components/PageBand";
import { Button } from "@/components/ui/button";
import { PlanUploadLink } from "@/features/plans";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { cn } from "@/lib/utils";
import { AddFloorsLink } from "../locations/AddFloorsLink";
import { STRUCTURE_LOCKED } from "../lockedText";
import type { LocationBand } from "./locationBand";

export function LocationHeader({
	project,
	band,
	tower,
	canEdit,
	menu,
	uploadLocationId,
}: {
	project: ProjectSummary;
	band: LocationBand;
	tower: StructureTower | undefined;
	canEdit: boolean;
	menu: ReactNode;
	uploadLocationId: string | undefined;
}) {
	const desktop = useIsDesktop();
	const projectId = project.id;

	return (
		<PageBand>
			<div className="grid grid-cols-[1fr_auto] items-center gap-x-(--space-3) gap-y-(--space-2) md:items-start md:gap-x-(--space-4)">
				<div className="min-w-0 md:col-start-1 md:row-start-1">
					{band.parent.kind === "project" ? (
						<BackLink to="/projects/$projectId" params={{ projectId }}>
							{project.name}
						</BackLink>
					) : (
						<BackLink
							to="/projects/$projectId/locations/$locationId"
							params={{ projectId, locationId: band.parent.id }}
						>
							{band.parent.name}
						</BackLink>
					)}
				</div>
				<div className="col-start-2 row-start-1 flex items-center gap-(--space-2) md:row-start-2">
					{desktop && canEdit && tower && tower.floors.length > 0 && (
						<Button asChild variant="outline">
							<AddFloorsLink projectId={projectId} towerId={tower.id}>
								<ListPlus className="size-4.5" aria-hidden="true" />
								Adicionar andares
							</AddFloorsLink>
						</Button>
					)}
					{desktop && uploadLocationId && (
						<Button asChild variant="outline">
							<PlanUploadLink
								projectId={projectId}
								locationId={uploadLocationId}
							>
								<Upload aria-hidden="true" />
								Subir planta
							</PlanUploadLink>
						</Button>
					)}
					{menu}
				</div>
				<div className="col-span-2 row-start-2 grid min-w-0 gap-(--space-2) md:col-span-1 md:col-start-1">
					<h1
						className={cn(
							"text-[1.75rem] leading-[1.15] font-semibold tracking-tight text-balance [overflow-wrap:anywhere] md:text-4xl",
							band.mono && "font-mono",
						)}
					>
						{band.title}
					</h1>
					<p className="text-sm text-muted-foreground">{band.meta}</p>
					{!canEdit && <LockLine>{STRUCTURE_LOCKED}</LockLine>}
				</div>
			</div>
		</PageBand>
	);
}
