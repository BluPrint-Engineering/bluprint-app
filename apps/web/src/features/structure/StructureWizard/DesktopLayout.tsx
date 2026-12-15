import { PreviewPanel } from "./preview/PreviewPanel";
import { StepSection } from "./steps/StepSection";
import type { StepContext, WizardStep } from "./steps/wizardSteps";

export function DesktopLayout({
	steps,
	context,
}: {
	steps: readonly WizardStep[];
	context: StepContext;
}) {
	return (
		<div className="grid items-start gap-(--space-8) md:grid-cols-[minmax(0,1fr)_360px]">
			<div className="grid gap-(--space-5)">
				{steps.map(
					(step, at) =>
						step.id !== "preview" && (
							<StepSection
								key={step.id}
								number={at + 1}
								title={step.title}
								description={step.describe(context)}
								help={step.help(context)}
								section={step.id}
								desktop
							>
								{step.render(context)}
							</StepSection>
						),
				)}
			</div>
			<PreviewPanel layout="aside" {...context.panel} />
		</div>
	);
}
