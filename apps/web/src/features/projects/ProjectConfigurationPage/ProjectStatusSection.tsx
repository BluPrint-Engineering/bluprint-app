import type { ProjectSummary } from "@bluprint/shared";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { LockNote } from "@/components/LockNote";
import { SectionCard } from "@/components/SectionCard";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { ProjectStatusBadge } from "../components/ProjectStatusBadge";
import { DeliverProjectDialog } from "./DeliverProject/DeliverProjectDialog";
import { SECTION_ID } from "./sections";

const ACTIVE_TEXT = "Entregue quando a obra for passada ao cliente.";
const ACTIVE_HELP =
	"Depois da entrega, a obra fica fechada e não pode ser reaberta.";
const CLOSED_TEXT =
	"A obra está fechada: nada mais pode ser alterado.\nOs relatórios continuam disponíveis.";

const dayFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });

function statusText({ status, delivery }: ProjectSummary) {
	if (status === "active") return ACTIVE_TEXT;
	if (!delivery) return CLOSED_TEXT;
	const when = `Entregue em ${dayFormat.format(new Date(delivery.at))}`;
	return `${when}${delivery.by ? ` por ${delivery.by}` : ""}.\n${CLOSED_TEXT}`;
}

export function ProjectStatusSection({ project }: { project: ProjectSummary }) {
	const [confirming, setConfirming] = useState(false);
	const active = project.status === "active";
	const assistant = project.role === "assistant";

	return (
		<>
			<SectionCard
				id={SECTION_ID.status}
				title="Status da obra"
				help={active ? ACTIVE_HELP : undefined}
			>
				<div className="flex flex-wrap items-center justify-between gap-(--space-3)">
					<div className="grid min-w-0 flex-[1_1_16rem] justify-items-start gap-(--space-2)">
						<ProjectStatusBadge status={project.status} />
						<span className="text-sm text-pretty text-muted-foreground">
							<TextLines>{statusText(project)}</TextLines>
						</span>
					</div>
					{active && !assistant && (
						<Button variant="outline" onClick={() => setConfirming(true)}>
							<CircleCheck className="size-4.5" aria-hidden />
							Entregar obra
						</Button>
					)}
				</div>
				{active && assistant && (
					<LockNote>
						Só o gerente de obra ou o admin da construtora entrega a obra.
					</LockNote>
				)}
			</SectionCard>
			{active && !assistant && (
				<DeliverProjectDialog
					project={project}
					open={confirming}
					onOpenChange={setConfirming}
				/>
			)}
		</>
	);
}
