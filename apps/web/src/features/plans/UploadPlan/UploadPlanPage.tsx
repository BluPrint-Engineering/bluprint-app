import { useEffect, useMemo, useRef, useState } from "react";
import { PageMain } from "@/components/PageBand";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { usePlanCrop } from "./Crop/usePlanCrop";
import { DesktopFlow } from "./DesktopFlow";
import { keepPlanFile } from "./Details/keptPlanFile";
import { PlanDetails } from "./Details/PlanDetails";
import { usePlanDetails, useReopenKeptPlan } from "./Details/usePlanDetails";
import { FileChoice } from "./file/FileChoice";
import { outdatedForPdf, planFileAccept } from "./file/planFile";
import { MobileFlow } from "./MobileFlow";
import type { PreviewSource } from "./preview/PlanPreview";
import { type PagePreview, usePagePreview } from "./preview/usePagePreview";
import { type BandFile, UploadBand } from "./UploadBand";
import { type UploadState, useUploadPlan } from "./useUploadPlan";

function bandFile(state: UploadState): BandFile | null {
	switch (state.kind) {
		case "pdf":
			return { name: state.file.name, kind: "pdf", pages: state.pdf.pageCount };
		case "image":
			return { name: state.file.name, kind: "image" };
		default:
			return null;
	}
}

function previewSource(
	state: UploadState,
	page: number | null,
	pagePreview: PagePreview,
): PreviewSource {
	if (state.kind === "image") {
		return { kind: "ready", alt: "Prévia da imagem", ...state.image };
	}
	if (pagePreview.kind !== "ready") return pagePreview;
	return { ...pagePreview, alt: `Prévia da página ${page}` };
}

function cancelToFile(
	reset: () => void,
	setReturnFocus: (next: boolean) => void,
) {
	return () => {
		setReturnFocus(true);
		reset();
	};
}

function PlanForm({
	details,
	origin,
	buttons,
}: {
	details: ReturnType<typeof usePlanDetails>;
	origin: string | undefined;
	buttons: boolean;
}) {
	return (
		<PlanDetails
			name={details.name}
			hint={details.hint}
			onName={details.onName}
			disciplines={details.disciplines}
			disciplineId={details.disciplineId}
			onDiscipline={details.onDiscipline}
			replaced={details.replaced}
			structure={details.structure}
			origin={origin}
			locationIds={details.locationIds}
			onLocations={details.onLocations}
			locationCount={details.locationCount}
			save={details.save}
			buttons={buttons}
		/>
	);
}

export function UploadPlanPage({
	projectId,
	locationId,
	disciplineId,
}: {
	projectId: string;
	locationId: string | undefined;
	disciplineId: string | undefined;
}) {
	const outdated = useMemo(() => outdatedForPdf(navigator.userAgent), []);
	const pdfAllowed = outdated === null;
	const desktop = useIsDesktop();
	const input = useRef<HTMLInputElement>(null);
	const [returnFocus, setReturnFocus] = useState(false);
	const upload = useUploadPlan(pdfAllowed);
	const { state, page } = upload;
	const pagePreview = usePagePreview(
		state.kind === "pdf" ? state.pdf : null,
		page,
	);
	const opened = state.kind === "pdf" || state.kind === "image" ? state : null;
	const preview = previewSource(state, page, pagePreview);
	const crop = usePlanCrop(opened, page, upload.crop, upload.setCrop);
	const details = usePlanDetails({
		projectId,
		origin: locationId,
		disciplineFromSearch: disciplineId,
		opened,
		page,
		crop: upload.crop,
		cropFailed: crop?.failed === true,
		onAnotherPage: upload.clearPage,
		onCancel: cancelToFile(upload.reset, setReturnFocus),
	});
	useReopenKeptPlan(projectId, details.draft, upload.choose);
	useEffect(() => {
		if (opened) keepPlanFile(projectId, opened.file);
	}, [opened, projectId]);
	const pick = () => input.current?.click();
	const form = (
		<PlanForm details={details} origin={locationId} buttons={desktop} />
	);

	return (
		<>
			<UploadBand
				projectId={projectId}
				locationId={locationId}
				file={bandFile(state)}
				problem={upload.problem}
				onSwap={pick}
			/>
			<PageMain>
				{!opened ? (
					<FileChoice
						outdatedForPdf={outdated}
						opening={state.kind === "opening" ? state.opening : null}
						problem={upload.problem}
						focusChoose={returnFocus}
						onPick={pick}
					/>
				) : desktop ? (
					<DesktopFlow
						opened={opened}
						page={page}
						onPage={upload.selectPage}
						preview={preview}
						crop={crop}
						details={form}
					/>
				) : (
					<MobileFlow
						opened={opened}
						step={upload.step}
						onStep={upload.setStep}
						page={page}
						onPage={upload.selectPage}
						preview={preview}
						crop={crop}
						details={form}
						save={details.save}
					/>
				)}
			</PageMain>
			<input
				ref={input}
				type="file"
				accept={planFileAccept(pdfAllowed)}
				hidden
				aria-label="Arquivo da planta"
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = "";
					if (file) void upload.choose(file);
				}}
			/>
		</>
	);
}
