import type { ProjectSummary } from "@bluprint/shared";
import { useState } from "react";
import { LockLine } from "@/components/LockLine";
import { BackLink, PageBand, PageMain } from "@/components/PageBand";
import { STRUCTURE_LOCKED } from "../../lockedText";
import { StructureWizard } from "../StructureWizard";
import { DeliveredBlock, H1 } from "./pageParts";

export function NewStructurePage({
	project,
	onReopen,
}: {
	project: ProjectSummary;
	onReopen: () => void;
}) {
	const delivered = project.status === "delivered";
	const [tourSlot, setTourSlot] = useState<HTMLElement | null>(null);
	return (
		<>
			<PageBand
				back={
					<BackLink
						to="/projects/$projectId"
						params={{ projectId: project.id }}
						activeOptions={{ exact: true }}
					>
						{project.name}
					</BackLink>
				}
				corner={<div ref={setTourSlot} />}
			>
				<h1 className={H1}>Montar estrutura</h1>
				{delivered ? (
					<LockLine>{STRUCTURE_LOCKED}</LockLine>
				) : (
					<p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
						{project.name} · nada é salvo antes de criar
					</p>
				)}
			</PageBand>
			<PageMain>
				{delivered ? (
					<DeliveredBlock projectId={project.id} />
				) : (
					<StructureWizard
						project={project}
						tourSlot={tourSlot}
						onReopen={onReopen}
					/>
				)}
			</PageMain>
		</>
	);
}
