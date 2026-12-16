import { type ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useBottomBarHeight } from "@/lib/useBottomBarHeight";
import type { CropView } from "./Crop/usePlanCrop";
import type { OpenedFile } from "./file/openedFile";
import { PagePicker } from "./pdfPages/PagePicker";
import { PlanPreview, type PreviewSource } from "./preview/PlanPreview";
import { stepsFor, type UploadStep } from "./steps/steps";
import { UploadSteps } from "./steps/UploadSteps";

function MobileBar({ children }: { children: ReactNode }) {
	const bar = useRef<HTMLDivElement>(null);
	useBottomBarHeight(bar);
	return (
		<div
			ref={bar}
			className="fixed inset-x-0 bottom-0 z-30 flex gap-(--space-2) border-t border-border bg-background px-(--page-pad) pt-(--space-3) pb-[max(var(--space-3),env(safe-area-inset-bottom))]"
		>
			{children}
		</div>
	);
}

export function MobileFlow({
	opened,
	step,
	onStep,
	page,
	onPage,
	preview,
	crop,
}: {
	opened: OpenedFile;
	step: UploadStep;
	onStep: (step: UploadStep) => void;
	page: number | null;
	onPage: (page: number) => void;
	preview: PreviewSource;
	crop: CropView | null;
}) {
	const go = (next: UploadStep) => {
		onStep(next);
		window.scrollTo({ top: 0 });
	};
	return (
		<div className="grid gap-(--space-5) pb-(--bottom-bar-height)">
			<UploadSteps steps={stepsFor(opened.kind)} current={step} />
			{step === "page" && opened.kind === "pdf" ? (
				<>
					<PagePicker pdf={opened.pdf} selected={page} onSelect={onPage} />
					<MobileBar>
						<Button
							type="button"
							size="lg"
							className="flex-1"
							disabled={page === null}
							onClick={() => go("preview")}
						>
							Continuar
						</Button>
					</MobileBar>
				</>
			) : (
				<>
					<PlanPreview source={preview} crop={crop} />
					{opened.kind === "pdf" && (
						<MobileBar>
							<Button
								type="button"
								variant="outline"
								size="lg"
								className="flex-1"
								onClick={() => go("page")}
							>
								Voltar
							</Button>
						</MobileBar>
					)}
				</>
			)}
		</div>
	);
}
