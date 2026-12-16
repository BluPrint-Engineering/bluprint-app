import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { STEP_NAMES, type UploadStep } from "./steps";

export function UploadSteps({
	steps,
	current,
}: {
	steps: readonly UploadStep[];
	current: UploadStep;
}) {
	const at = steps.indexOf(current);
	return (
		<ol aria-label="Passos" className="flex gap-(--space-2)">
			{steps.map((step, index) => {
				const done = index < at;
				const now = index === at;
				return (
					<li
						key={step}
						aria-current={now ? "step" : undefined}
						className={cn(
							"flex h-10 flex-1 items-center justify-center gap-(--space-2) rounded-lg text-sm font-medium",
							done && "bg-primary/10 text-primary",
							now && "bg-primary text-primary-foreground",
							!done && !now && "bg-secondary text-muted-foreground",
						)}
					>
						{done ? (
							<>
								<Check className="size-4" aria-hidden="true" />
								<span className="sr-only">Feito:</span>
							</>
						) : (
							<span aria-hidden="true">{index + 1}</span>
						)}
						{STEP_NAMES[step]}
					</li>
				);
			})}
		</ol>
	);
}
