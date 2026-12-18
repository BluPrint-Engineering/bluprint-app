import type { Plan } from "@bluprint/shared";
import { type CSSProperties, type ReactNode, type Ref, useState } from "react";
import { DisciplineDot } from "@/components/DisciplineDot";
import { LoadFailure } from "@/components/LoadFailure";
import { cn } from "@/lib/utils";
import type { Fraction, PlanMarker } from "../PlanCanvas/geometry";
import { PlanCanvas } from "../PlanCanvas/PlanCanvas";
import { planImageUrl } from "./shownPlan";

export function PlanImage({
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
	plan: Plan;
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
	const [failed, setFailed] = useState(false);
	if (failed) {
		return (
			<LoadFailure
				state="failed"
				title="Não foi possível abrir a imagem da planta"
				onRetry={() => setFailed(false)}
			/>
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
				imageUrl={planImageUrl(plan)}
				imageAlt={`Planta: ${plan.name}`}
				imageSize={plan}
				onImageError={() => setFailed(true)}
				markers={markers}
				selectedId={selectedId}
				{...(onMarkerSelect && { onMarkerSelect })}
				draft={draft}
				{...(onPlanTap && { onPlanTap })}
				padding={
					short
						? `var(--space-2) ${sides}`
						: `var(--space-12) ${sides} calc(var(--space-12) + var(--space-2))`
				}
				className="bg-field-surface"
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
