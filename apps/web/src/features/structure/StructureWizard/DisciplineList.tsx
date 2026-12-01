import type { DisciplineDefaults } from "./disciplineAdjustments";

export function DisciplineList({
	disciplines,
}: {
	disciplines: readonly DisciplineDefaults[];
}) {
	return (
		<section className="grid gap-(--space-2)">
			<h3 className="font-semibold">Disciplinas da obra</h3>
			<ul className="divide-y divide-border rounded-lg border border-border">
				{disciplines
					.filter(({ type }) => type !== "general")
					.map((discipline) => (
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
		</section>
	);
}
