import { useId } from "react";
import type { TooltipRenderProps } from "react-joyride";
import { Button } from "@/components/ui/button";

export function TourPopover({
	index,
	size,
	isLastStep,
	step,
	backProps,
	primaryProps,
	skipProps,
}: TooltipRenderProps) {
	const counterId = useId();
	const textId = useId();
	return (
		<div
			role="dialog"
			aria-modal="true"
			aria-labelledby={counterId}
			aria-describedby={textId}
			data-tour-layer=""
			className="grid w-[min(calc(100vw-2rem),22rem)] gap-(--space-3) rounded-xl bg-popover p-(--space-4) text-popover-foreground shadow-(--shadow-lg) ring-1 ring-border"
		>
			<p id={counterId} className="text-sm text-muted-foreground">
				Tutorial · {index + 1} de {size}
			</p>
			<p id={textId} className="text-base text-pretty">
				{step.content}
			</p>
			<div className="flex items-center gap-(--space-2)">
				<Button
					{...skipProps}
					aria-label="Pular"
					title={undefined}
					variant="ghost"
					size="lg"
					className="mr-auto"
				>
					Pular
				</Button>
				{index > 0 && (
					<Button
						{...backProps}
						aria-label="Voltar"
						title={undefined}
						variant="outline"
						size="lg"
					>
						Voltar
					</Button>
				)}
				<Button
					{...primaryProps}
					aria-label={isLastStep ? "Entendi" : "Próximo"}
					title={undefined}
					size="lg"
				>
					{isLastStep ? "Entendi" : "Próximo"}
				</Button>
			</div>
		</div>
	);
}
