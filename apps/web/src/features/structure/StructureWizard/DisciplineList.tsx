import {
	SectionFailure,
	SectionSkeleton,
} from "../ConfigurationSections/SectionLoad";
import {
	type DisciplineDefaults,
	listedDisciplines,
} from "./disciplineAdjustments";

export interface CatalogLoad {
	state: "loading" | "failed" | "offline" | undefined;
	retry: () => void;
}

export function DisciplineList({
	disciplines,
	catalog,
}: {
	disciplines: readonly DisciplineDefaults[];
	catalog: CatalogLoad;
}) {
	const listed = listedDisciplines(disciplines);
	return (
		<section className="grid gap-(--space-2)">
			<h3 className="font-semibold">Disciplinas da obra</h3>
			{catalog.state === "loading" && listed.length === 0 && (
				<SectionSkeleton label="Carregando disciplinas" />
			)}
			{(catalog.state === "failed" || catalog.state === "offline") && (
				<SectionFailure
					state={catalog.state}
					what="as disciplinas"
					onRetry={catalog.retry}
				/>
			)}
			{listed.length > 0 && (
				<ul className="divide-y divide-border rounded-lg border border-border">
					{listed.map((discipline) => (
						<li
							key={discipline.id}
							className="flex items-center justify-between gap-(--space-3) p-(--space-3)"
						>
							<div>
								<p className="font-medium">{discipline.name}</p>
								<p className="text-sm text-muted-foreground">
									{discipline.appliesEverywhere
										? "Na obra toda"
										: "Só onde for ligada"}
								</p>
							</div>
							{discipline.type === "base" && (
								<span className="rounded-full bg-muted px-(--space-2) py-1 text-xs font-medium">
									Padrão
								</span>
							)}
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
