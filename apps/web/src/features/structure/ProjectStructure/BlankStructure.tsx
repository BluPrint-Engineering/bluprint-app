import type { ProjectSummary, Structure } from "@bluprint/shared";
import { Link } from "@tanstack/react-router";
import { Layers, ListPlus } from "lucide-react";
import type { RefObject } from "react";
import { StateBlock } from "@/components/StateBlock";
import { Button } from "@/components/ui/button";
import type { Adding } from "../components/useAdding";
import { TowerForm } from "./TowerForm";

export function BlankStructure({
	project,
	structure,
	adding,
	towerOpener,
	canEdit,
}: {
	project: ProjectSummary;
	structure: Structure;
	adding: Adding;
	towerOpener: RefObject<HTMLButtonElement | null>;
	canEdit: boolean;
}) {
	return canEdit ? (
		<div className="grid gap-(--space-6)">
			<StateBlock
				icon={Layers}
				title="A obra ainda não tem estrutura"
				description="Monte torres, andares, unidades e áreas comuns de uma vez. Depois, tudo se ajusta na fachada."
			>
				<div className="grid w-full justify-items-center gap-(--space-2) md:w-auto">
					<Button asChild size="lg" className="max-md:w-full">
						<Link
							to="/projects/$projectId/structure/new"
							params={{ projectId: project.id }}
						>
							<ListPlus className="size-5" aria-hidden="true" />
							Montar estrutura
						</Link>
					</Button>
					{!adding.is("tower") && (
						<Button
							ref={towerOpener}
							variant="ghost"
							className="max-md:w-full"
							onClick={() => adding.open("tower")}
						>
							Adicionar uma torre por vez
						</Button>
					)}
				</div>
			</StateBlock>
			{adding.is("tower") && (
				<div className="mx-auto w-full max-w-(--content-max)">
					<TowerForm
						projectId={project.id}
						structure={structure}
						adding={adding}
					/>
				</div>
			)}
		</div>
	) : (
		<StateBlock
			icon={Layers}
			title="A obra ainda não tem estrutura"
			description="A estrutura aparece aqui quando alguém da equipe montar a obra."
		/>
	);
}
