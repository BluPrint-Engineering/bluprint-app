import type { ReactNode } from "react";
import type { CropView } from "./Crop/usePlanCrop";
import type { OpenedFile } from "./file/openedFile";
import { PagePicker } from "./pdfPages/PagePicker";
import { PlanPreview, type PreviewSource } from "./preview/PlanPreview";
import { STEP_NAMES } from "./steps/steps";

function FlowSection({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<section aria-label={title} className="grid gap-(--space-3)">
			<h2 className="text-lg font-semibold tracking-tight">{title}</h2>
			{children}
		</section>
	);
}

export function DesktopFlow({
	opened,
	page,
	onPage,
	preview,
	crop,
	details,
}: {
	opened: OpenedFile;
	page: number | null;
	onPage: (page: number) => void;
	preview: PreviewSource;
	crop: CropView | null;
	details: ReactNode;
}) {
	return (
		<div className="grid items-start gap-(--space-8) lg:grid-cols-[minmax(0,1fr)_22rem]">
			<div className="grid min-w-0 gap-(--space-8)">
				{opened.kind === "pdf" && (
					<FlowSection title={STEP_NAMES.page}>
						<PagePicker pdf={opened.pdf} selected={page} onSelect={onPage} />
					</FlowSection>
				)}
				<FlowSection title={STEP_NAMES.preview}>
					<PlanPreview source={preview} crop={crop} />
				</FlowSection>
			</div>
			<aside className="grid gap-(--space-4) lg:sticky lg:top-4">
				<h2 className="text-lg font-semibold tracking-tight">
					{STEP_NAMES.details}
				</h2>
				{details}
			</aside>
		</div>
	);
}
