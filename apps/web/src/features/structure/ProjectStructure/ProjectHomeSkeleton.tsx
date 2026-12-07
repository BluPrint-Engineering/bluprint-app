import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TOWER_CARD, TOWER_FACTS, TOWER_GRID } from "./TowerCards";

const CARDS = ["first", "second", "desktop-only"];
const FACTS = ["floors", "units", "areas", "typologies"];

export function ProjectHomeSkeleton() {
	return (
		<div
			role="status"
			aria-label="Carregando estrutura"
			aria-busy="true"
			className="grid gap-(--space-3)"
		>
			<div className="flex items-center justify-between gap-(--space-3)">
				<Skeleton className="h-6 w-20" />
				<Skeleton className="h-(--control-h) w-28 rounded-lg" />
			</div>
			<ul aria-hidden="true" className={TOWER_GRID}>
				{CARDS.map((card) => (
					<li
						key={card}
						className={cn(
							TOWER_CARD,
							card === "desktop-only" && "max-md:hidden",
						)}
					>
						<div className="flex h-7 items-center justify-between">
							<Skeleton className="h-5 w-24" />
							<Skeleton className="size-5" />
						</div>
						<div className={TOWER_FACTS}>
							{FACTS.map((fact) => (
								<div key={fact} className="contents">
									<div className="flex h-5 items-center">
										<Skeleton className="h-3.5 w-20 bg-border" />
									</div>
									<div className="flex h-5 items-center">
										<Skeleton className="h-3.5 w-3/4 bg-border" />
									</div>
								</div>
							))}
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
