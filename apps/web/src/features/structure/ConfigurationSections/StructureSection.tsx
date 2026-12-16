import type { ProjectSummary, Structure } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, ListPlus } from "lucide-react";
import { LockNote } from "@/components/LockNote";
import { SectionCard, SectionNote } from "@/components/SectionCard";
import { SectionFailure, SectionSkeleton } from "@/components/SectionLoad";
import { Button } from "@/components/ui/button";
import { firstLoadState } from "@/lib/firstLoadState";
import { isBlankStructure, structureQueryOptions } from "../api/structure";
import { AssistantButton } from "../locations/AddFloorsLink";
import { plural } from "../plural";
import { STRUCTURE_SECTION_ID } from "./sectionIds";

const LOCKED = "Só leitura.";
const EDIT_HELP =
	"Torre, andar e unidade têm “Adicionar” e um menu em cada item.";

function countLine({ counts }: Structure) {
	return [
		plural(counts.towers, "torre", "torres"),
		plural(counts.floors, "andar", "andares"),
		plural(counts.units, "unidade", "unidades"),
		plural(counts.commonAreas, "área comum", "áreas comuns"),
	].join(" · ");
}

export function StructureSection({ project }: { project: ProjectSummary }) {
	const query = useQuery(structureQueryOptions(project.id));
	const delivered = project.status === "delivered";
	const structure = query.data;
	const editable = !delivered && structure && !isBlankStructure(structure);

	return (
		<SectionCard
			id={STRUCTURE_SECTION_ID}
			title="Estrutura"
			help={editable ? EDIT_HELP : undefined}
		>
			{query.data ? (
				isBlankStructure(query.data) ? (
					<>
						<SectionNote>A obra ainda não tem estrutura.</SectionNote>
						{delivered ? (
							<LockNote>{LOCKED}</LockNote>
						) : (
							<Button
								asChild
								size="lg"
								className="justify-self-start max-md:w-full"
							>
								<Link
									to="/projects/$projectId/structure/new"
									params={{ projectId: project.id }}
								>
									<ListPlus className="size-5" aria-hidden />
									Montar estrutura
								</Link>
							</Button>
						)}
					</>
				) : (
					<>
						<span className="text-base font-medium">
							{countLine(query.data)}
						</span>
						<div className="flex flex-wrap gap-(--space-2)">
							<Button asChild variant="outline" className="max-md:flex-1">
								<Link
									to="/projects/$projectId"
									params={{ projectId: project.id }}
								>
									Abrir estrutura
									<ChevronRight className="size-4.5" aria-hidden />
								</Link>
							</Button>
							{!delivered && (
								<AssistantButton
									projectId={project.id}
									towers={query.data.towers}
								/>
							)}
						</div>
						{delivered ? (
							<LockNote>{LOCKED}</LockNote>
						) : (
							<SectionNote>
								Edite na própria torre, andar ou unidade.
							</SectionNote>
						)}
					</>
				)
			) : (
				<StructureLoad query={query} />
			)}
		</SectionCard>
	);
}

function StructureLoad({
	query,
}: {
	query: Parameters<typeof firstLoadState>[0];
}) {
	const state = firstLoadState(query);
	return state === "loading" ? (
		<SectionSkeleton label="Carregando estrutura" />
	) : (
		<SectionFailure
			state={state}
			what="a estrutura"
			onRetry={() => query.refetch()}
		/>
	);
}
