import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { useBottomBarHeight } from "@/lib/useBottomBarHeight";
import { cn } from "@/lib/utils";
import { PREVIEW_TITLE_ID } from "./preview/PreviewPanel";
import { StepSection } from "./steps/StepSection";
import type { WizardStepState } from "./steps/useWizardStep";
import type { StepContext, WizardStep } from "./steps/wizardSteps";

function MobileBar({ children }: { children: React.ReactNode }) {
	const bar = useRef<HTMLDivElement>(null);
	useBottomBarHeight(bar);
	return (
		<div
			ref={bar}
			className="fixed inset-x-0 bottom-0 z-30 grid gap-(--space-3) border-t border-border bg-background px-(--page-pad) pt-(--space-3) pb-[max(var(--space-3),env(safe-area-inset-bottom))]"
		>
			{children}
		</div>
	);
}

export function MobileLayout({
	steps,
	wizardStep,
	context,
	locked,
	validate,
	blocker,
	createButton,
}: {
	steps: readonly WizardStep[];
	wizardStep: WizardStepState;
	context: StepContext;
	locked: boolean;
	validate: () => boolean;
	blocker: React.ReactNode;
	createButton: React.ReactNode;
}) {
	const { step, next, back, top } = wizardStep;
	const lastStep = steps.length - 1;
	const current = steps[step];
	const upcoming = steps[step + 1];
	return (
		<div
			ref={top}
			className="grid scroll-mt-4 gap-(--space-5) pb-(--bottom-bar-height)"
		>
			<div className="grid gap-(--space-2)">
				<span className="text-sm text-muted-foreground">
					Passo {step + 1} de {steps.length}
				</span>
				<div className="flex gap-1" aria-hidden="true">
					{steps.map((each, at) => (
						<span
							key={each.id}
							className={cn(
								"h-1 flex-1 rounded-full",
								at <= step ? "bg-primary" : "bg-border",
							)}
						/>
					))}
				</div>
			</div>
			{current && (
				<StepSection
					key={current.id}
					number={step + 1}
					title={current.title}
					description={current.describe(context)}
					help={current.help(context)}
					section={current.id}
					desktop={false}
					titleId={current.id === "preview" ? PREVIEW_TITLE_ID : undefined}
				>
					{current.render(context)}
				</StepSection>
			)}
			<MobileBar>
				{step === lastStep && blocker}
				<div className="flex gap-(--space-2)">
					{step > 0 && (
						<Button
							type="button"
							variant="outline"
							size="lg"
							className="flex-1"
							disabled={locked}
							onClick={back}
						>
							Voltar
						</Button>
					)}
					{upcoming ? (
						<Button
							type="button"
							size="lg"
							className="flex-2"
							disabled={locked}
							onClick={() => {
								if (step === 0 && !validate()) return;
								next();
							}}
						>
							Continuar · {upcoming.title}
						</Button>
					) : (
						<div className="flex-2">{createButton}</div>
					)}
				</div>
			</MobileBar>
		</div>
	);
}
