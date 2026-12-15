import { type MouseEventHandler, useId } from "react";
import { LIFECYCLE, type TooltipRenderProps } from "react-joyride";
import { Button } from "@/components/ui/button";

export function TourPopover({
	controls,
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
	// react-joyride 3.2.0 mounts the balloon transparent but clickable while it scrolls to the stop; Próximo, Voltar or Entendi clicked then end the stop without step:after and leave the overlay with no balloon.
	const onceShown =
		(handler: MouseEventHandler<HTMLElement>): MouseEventHandler<HTMLElement> =>
		(event) => {
			if (controls.info().lifecycle === LIFECYCLE.TOOLTIP) handler(event);
		};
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
					onClick={onceShown(skipProps.onClick)}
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
						onClick={onceShown(backProps.onClick)}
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
					onClick={onceShown(primaryProps.onClick)}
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
