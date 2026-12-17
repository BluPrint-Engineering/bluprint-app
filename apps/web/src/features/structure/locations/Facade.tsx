import type { StructureTower } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useFacadeColumns } from "@/components/facadeColumns";
import { Skeleton } from "@/components/ui/skeleton";
import { projectPendingPinsQueryOptions } from "@/features/pins";
import { cn } from "@/lib/utils";
import { floorLabel, isNumberedFloor } from "@/utils/floorLabel";
import { plural } from "../plural";

const SKELETON_ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const CHIP =
	"flex min-h-(--tap-min) min-w-0 items-center justify-center rounded-md px-(--space-2) text-sm outline-none focus-visible:shadow-(--shadow-focus)";

function withPending(label: string, count: number | undefined) {
	return count ? `${label}, ${plural(count, "pendente", "pendentes")}` : label;
}

function PendingPill({
	count,
	className,
}: {
	count: number | undefined;
	className?: string;
}) {
	if (!count) return null;
	return (
		<span
			aria-hidden="true"
			className={cn(
				"min-w-4 shrink-0 rounded-full bg-foreground px-1.5 text-center font-sans text-xs leading-4 font-semibold text-background tabular-nums",
				className,
			)}
		>
			{count}
		</span>
	);
}

export function Facade({
	projectId,
	tower,
	label,
	from,
}: {
	projectId: string;
	tower: StructureTower;
	label: string;
	from: string;
}) {
	const floors = [...tower.floors].reverse();
	const widest = Math.max(1, ...floors.map((floor) => floor.units.length));
	const longest = Math.max(
		1,
		...floors.flatMap((floor) => floor.units.map((unit) => unit.name.length)),
	);
	const { ref, columns } = useFacadeColumns(widest, longest);
	const stacked = Math.ceil(widest / columns) > 1;
	const { data: pending } = useQuery(projectPendingPinsQueryOptions(projectId));

	return (
		<ul
			ref={ref}
			aria-label={label}
			style={{ "--columns": columns } as React.CSSProperties}
			className="grid gap-(--gap) [--char:8.4px] [--gap:6px] [--label:76px] [--min-cell:44px] [--pad:10px] md:[--label:88px] md:[--pad:18px]"
		>
			{floors.map((floor) => {
				const short = floorLabel(floor.name);

				return (
					<li
						key={floor.id}
						className={cn(
							"grid grid-cols-[var(--label)_minmax(0,1fr)] items-start gap-x-(--gap) gap-y-(--gap)",
							stacked &&
								"not-last:border-b not-last:border-border not-last:pb-(--gap)",
						)}
					>
						<Link
							to="/projects/$projectId/locations/$locationId"
							params={{ projectId, locationId: floor.id }}
							aria-label={withPending(floor.name, pending?.get(floor.id))}
							title={floor.name}
							className={cn(
								CHIP,
								"justify-start px-0.5 text-left text-xs font-semibold md:text-sm text-muted-foreground hover:bg-muted hover:text-foreground md:px-(--space-2)",
								isNumberedFloor(short) && "font-mono",
							)}
						>
							<span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
								<span className="line-clamp-2 max-w-full min-w-0 break-words">
									{short}
								</span>
								<PendingPill count={pending?.get(floor.id)} />
							</span>
						</Link>
						{floor.units.length > 0 && (
							<div className="grid min-w-0 grid-cols-[repeat(var(--columns),minmax(0,132px))] gap-(--gap)">
								{floor.units.map((unit) => (
									<Link
										key={unit.id}
										to="/projects/$projectId/locations/$locationId"
										params={{ projectId, locationId: unit.id }}
										search={{ from }}
										aria-label={withPending(
											`Unidade ${unit.name}`,
											pending?.get(unit.id),
										)}
										className={cn(
											CHIP,
											"relative border border-input bg-card px-1 font-mono font-medium hover:bg-muted md:px-(--space-2)",
										)}
									>
										<span className="min-w-0 text-center break-words">
											{unit.name}
										</span>
										<PendingPill
											count={pending?.get(unit.id)}
											className="absolute -top-1 -right-1 ring-2 ring-card"
										/>
									</Link>
								))}
							</div>
						)}
						{floor.commonAreas.length > 0 && (
							<div
								className={cn(
									"col-start-2 flex min-w-0 flex-wrap gap-(--gap) *:min-w-0",
									floor.units.length === 0 && "*:flex-1",
								)}
							>
								{floor.commonAreas.map((area) => (
									<Link
										key={area.id}
										to="/projects/$projectId/locations/$locationId"
										params={{ projectId, locationId: area.id }}
										search={{ from }}
										aria-label={withPending(area.name, pending?.get(area.id))}
										title={area.name}
										className={cn(
											CHIP,
											"justify-start gap-(--space-2) bg-muted text-xs text-muted-foreground hover:bg-secondary hover:text-foreground",
										)}
									>
										<span className="truncate">{area.name}</span>
										<PendingPill count={pending?.get(area.id)} />
									</Link>
								))}
							</div>
						)}
					</li>
				);
			})}
		</ul>
	);
}

export function FacadeCard({ children }: { children: React.ReactNode }) {
	return (
		<div className="min-w-0 rounded-xl bg-card p-(--space-3) shadow-(--ring-hairline) md:p-(--space-5)">
			{children}
		</div>
	);
}

export function FacadeSkeleton() {
	return (
		<div
			role="status"
			aria-label="Carregando estrutura"
			aria-busy="true"
			className="grid gap-1.5 rounded-xl bg-card p-(--space-3) shadow-(--ring-hairline) md:p-(--space-5)"
		>
			{SKELETON_ROWS.map((row) => (
				<div key={row} className="flex items-center gap-(--space-3)">
					<Skeleton className="h-5 w-9 shrink-0" />
					<Skeleton className="h-11 flex-1" />
				</div>
			))}
		</div>
	);
}
