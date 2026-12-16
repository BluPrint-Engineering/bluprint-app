import type { Contractor, ProjectSummary } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { LockNote } from "@/components/LockNote";
import { SectionCard, SectionNote } from "@/components/SectionCard";
import { SectionFailure, SectionSkeleton } from "@/components/SectionLoad";
import { Button } from "@/components/ui/button";
import { firstLoadState } from "@/lib/firstLoadState";
import { contractorsQueryOptions } from "../api";

export const CONTRACTORS_SECTION_ID = "empresas";

function countLine(contractors: readonly Contractor[]) {
	const active = contractors.filter((contractor) => contractor.active).length;
	const inactive = contractors.length - active;
	return [
		active > 0 && (active === 1 ? "1 ativa" : `${active} ativas`),
		inactive > 0 &&
			(inactive === 1 ? "1 desativada" : `${inactive} desativadas`),
	]
		.filter(Boolean)
		.join(" · ");
}

export function ContractorsSection({ project }: { project: ProjectSummary }) {
	const query = useQuery(contractorsQueryOptions(project.id));
	const contractors = query.data?.items;
	const state = contractors ? undefined : firstLoadState(query);

	return (
		<SectionCard id={CONTRACTORS_SECTION_ID} title="Empresas da obra">
			{contractors ? (
				<>
					{contractors.length > 0 ? (
						<span className="text-base font-medium">
							{countLine(contractors)}
						</span>
					) : (
						<SectionNote>Nenhuma empresa cadastrada.</SectionNote>
					)}
					<Button
						asChild
						variant="outline"
						className="justify-self-start max-md:w-full"
					>
						<Link
							to="/projects/$projectId/contractors"
							params={{ projectId: project.id }}
						>
							Abrir empresas
							<ChevronRight className="size-4.5" aria-hidden />
						</Link>
					</Button>
					{project.status === "delivered" && <LockNote>Só leitura.</LockNote>}
				</>
			) : state === "loading" ? (
				<SectionSkeleton label="Carregando empresas" />
			) : (
				<SectionFailure
					state={state === "offline" ? "offline" : "failed"}
					what="as empresas"
					onRetry={() => query.refetch()}
				/>
			)}
		</SectionCard>
	);
}
