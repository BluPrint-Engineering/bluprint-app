import type { ReactNode } from "react";
import { BottomBar } from "@/components/BottomBar";
import { Button } from "@/components/ui/button";
import type { CropView } from "./Crop/usePlanCrop";
import { type PlanSave, SavePlanButton } from "./Details/PlanDetails";
import type { OpenedFile } from "./file/openedFile";
import { PagePicker } from "./pdfPages/PagePicker";
import { PlanPreview, type PreviewSource } from "./preview/PlanPreview";
import { stepsFor, type UploadStep } from "./steps/steps";
import { UploadSteps } from "./steps/UploadSteps";

function nextStep(
	steps: readonly UploadStep[],
	step: UploadStep,
): UploadStep | null {
	const at = steps.indexOf(step);
	return at >= 0 && at < steps.length - 1 ? (steps[at + 1] ?? null) : null;
}

export function MobileFlow({
	opened,
	step,
	onStep,
	page,
	onPage,
	preview,
	crop,
	details,
	save,
}: {
	opened: OpenedFile;
	step: UploadStep;
	onStep: (step: UploadStep) => void;
	page: number | null;
	onPage: (page: number) => void;
	preview: PreviewSource;
	crop: CropView | null;
	details: ReactNode;
	save: PlanSave;
}) {
	const steps = stepsFor(opened.kind);
	const upcoming = nextStep(steps, step);
	const go = (next: UploadStep) => {
		onStep(next);
		window.scrollTo({ top: 0 });
	};
	return (
		<div className="grid gap-(--space-5) pb-(--bottom-bar-height)">
			<UploadSteps steps={steps} current={step} />
			{step === "page" && opened.kind === "pdf" && (
				<PagePicker pdf={opened.pdf} selected={page} onSelect={onPage} />
			)}
			{step === "preview" && <PlanPreview source={preview} crop={crop} />}
			{step === "details" && details}
			<BottomBar>
				{step !== steps[0] && (
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="flex-1"
						onClick={() =>
							go(steps[Math.max(0, steps.indexOf(step) - 1)] ?? "page")
						}
					>
						Voltar
					</Button>
				)}
				{upcoming ? (
					<Button
						type="button"
						size="lg"
						className="flex-1"
						disabled={step === "page" && page === null}
						onClick={() => go(upcoming)}
					>
						Continuar
					</Button>
				) : (
					<SavePlanButton save={save} />
				)}
			</BottomBar>
		</div>
	);
}
