import type { Plan } from "@bluprint/shared";
import { type CSSProperties, useState } from "react";
import { DisciplineDot } from "@/components/DisciplineDot";
import { LoadFailure } from "@/components/LoadFailure";
import { cn } from "@/lib/utils";
import type { PlanMarker } from "../PlanCanvas/geometry";
import { PlanCanvas } from "../PlanCanvas/PlanCanvas";

export function PlanImage({
	plan,
	color,
	markers,
	selectedId = null,
	onMarkerSelect,
	compact = false,
}: {
	plan: Plan;
	color: string | null;
	markers: readonly PlanMarker[];
	selectedId?: string | null;
	onMarkerSelect?: (id: string) => void;
	compact?: boolean;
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
	return (
		<section
			aria-label={`Planta: ${plan.name}`}
			className={cn(
				"relative -mx-(--page-pad) overflow-hidden bg-field-surface ring-1 ring-border md:mx-0 md:rounded-xl",
				compact && "max-md:[--plan-pad-x:0px]",
			)}
			style={{ "--plan-side": side } as CSSProperties}
		>
			<PlanCanvas
				imageUrl={`/api/files/${plan.fileId}`}
				imageAlt={`Planta: ${plan.name}`}
				imageSize={plan}
				onImageError={() => setFailed(true)}
				markers={markers}
				selectedId={selectedId}
				{...(onMarkerSelect === undefined ? {} : { onMarkerSelect })}
				padding="var(--space-12) var(--plan-pad-x, var(--plan-side)) calc(var(--space-12) + var(--space-2))"
				className="bg-field-surface"
			/>
			<div className="pointer-events-none absolute top-3 left-3 flex min-h-9 max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full bg-card px-3 text-sm font-medium shadow-[var(--ring-hairline),var(--shadow-sm)]">
				<DisciplineDot color={color} />
				<span className="truncate">{plan.name}</span>
			</div>
		</section>
	);
}
