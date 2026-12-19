import type { ListedPlan } from "@bluprint/shared";
import type { CSSProperties, ReactNode, Ref } from "react";
import { DisciplineDot } from "@/components/DisciplineDot";
import { LoadFailure } from "@/components/LoadFailure";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Fraction, PlanMarker } from "../PlanCanvas/geometry";
import { PlanCanvas } from "../PlanCanvas/PlanCanvas";
import { usePlanImageRetry } from "./usePlanImageRetry";

export function PlanImage({
	projectId,
	plan,
	color,
	markers,
	selectedId = null,
	onMarkerSelect,
	draft,
	compact = false,
	short = false,
	onPlanTap,
	menu,
	hint,
	ref,
}: {
	projectId: string;
	plan: ListedPlan;
	color: string | null;
	markers: readonly PlanMarker[];
	selectedId?: string | null;
	onMarkerSelect?: ((id: string) => void) | undefined;
	draft?: PlanMarker | undefined;
	compact?: boolean;
	short?: boolean;
	onPlanTap?: ((fraction: Fraction) => void) | undefined;
	menu?: ReactNode;
	hint?: ReactNode;
	ref?: Ref<HTMLElement>;
}) {
	const image = usePlanImageRetry(projectId, plan);
	if (image.phase === "failed") {
		return (
			<LoadFailure
				state="failed"
				title="Não foi possível abrir a imagem da planta"
				onRetry={image.retry}
			/>
		);
	}
	if (image.phase === "retrying") {
		return (
			<div role="status" aria-busy="true" aria-label="Carregando a planta">
				<Skeleton className="h-48 w-full max-w-2xl" />
			</div>
		);
	}
	const side = `max(0px, (100% - 60dvh * ${plan.width / plan.height}) / 2)`;
	const sides = "var(--plan-pad-x, var(--plan-side))";
	return (
		<section
			ref={ref}
			tabIndex={-1}
			aria-label={`Planta: ${plan.name}`}
			className={cn(
				"relative -mx-(--page-pad) scroll-mt-(--space-2) overflow-hidden bg-field-surface ring-1 ring-border md:mx-0 md:rounded-xl",
				compact && "max-md:[--plan-pad-x:0px]",
			)}
			style={{ "--plan-side": side } as CSSProperties}
		>
			<PlanCanvas
				key={image.attempt}
				imageUrl={image.src}
				imageAlt={`Planta: ${plan.name}`}
				imageSize={plan}
				onImageError={image.onImageError}
				onImageLoad={image.onImageLoad}
				markers={markers}
				selectedId={selectedId}
				{...(onMarkerSelect && { onMarkerSelect })}
				draft={draft}
				{...(onPlanTap && image.drawn && { onPlanTap })}
				padding={
					short
						? `var(--space-2) ${sides}`
						: `var(--space-12) ${sides} calc(var(--space-12) + var(--space-2))`
				}
				className={cn(
					"bg-field-surface",
					image.phase === "rereading" && "[&_img]:invisible",
				)}
			/>
			{!short && hint}
			{!short && (
				<div
					className={cn(
						"pointer-events-none absolute top-3 left-3 flex min-h-9 max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full bg-card pl-3 text-sm font-medium shadow-[var(--ring-hairline),var(--shadow-sm)]",
						menu ? "pr-1" : "pr-3",
					)}
				>
					<DisciplineDot color={color} />
					<span className="truncate">{plan.name}</span>
					{menu}
				</div>
			)}
		</section>
	);
}
