import { SlidersHorizontal } from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { HelpTip } from "@/components/HelpTip";
import { TextLines } from "@/components/TextLines";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { nameTakenText } from "../../locations/reserveText";
import { plural } from "../../plural";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import type { ExtendFacts } from "../draft/towerNow";
import type { Edit } from "../draft/useWizardDraft";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { DraftBatch } from "../steps/DraftBatch";
import type { GoToField } from "../steps/useGoToField";
import type { StructureSubmit } from "../submit/useStructureSubmit";
import { CheckAside, CheckDialog } from "./CheckPanel";
import {
	markHint,
	type PreviewMarks,
	PreviewSummary,
	PreviewTowers,
	previewCells,
	ReserveBox,
	UntypedAlert,
} from "./Preview";
import type { LocationChecks } from "./useLocationCheck";
import type { PlanState } from "./usePlanPreview";

export const PREVIEW_ID = "plan-preview";
export const PREVIEW_TITLE_ID = "plan-preview-title";

export interface PreviewBatch {
	draft: WizardDraft;
	edit: Edit;
	disciplines: readonly DisciplineDefaults[];
	ready: boolean;
}

export interface PreviewPanelProps {
	plan: PlanState;
	facts: ExtendFacts | undefined;
	extending: boolean;
	failures: StructureSubmit["failures"];
	blocker: React.ReactNode;
	createButton: React.ReactNode;
	checks: LocationChecks;
	goToField: GoToField;
	marks: PreviewMarks;
	batch: PreviewBatch;
}

function MarkBar({
	marks,
	batch,
	compact,
	className,
}: {
	marks: PreviewMarks;
	batch: PreviewBatch;
	compact: boolean;
	className: string;
}) {
	const [batchOpen, setBatchOpen] = useState(false);
	const disciplinesButton = useRef<HTMLButtonElement>(null);
	const cancelButton = useRef<HTMLButtonElement>(null);
	const startButton = useRef<HTMLButtonElement>(null);
	const { marked } = marks;
	const size = compact ? "sm" : "default";

	const swap = (
		change: () => void,
		target: RefObject<HTMLButtonElement | null>,
	) => {
		flushSync(change);
		target.current?.focus();
	};

	const editFromBatch: Edit = (update, touched, options) => {
		const next = update(batch.draft);
		const done = batch.edit(() => next, touched, options);
		if (done && next.adjustments.length > batch.draft.adjustments.length) {
			marks.clear();
		}
		return done;
	};

	return (
		<div
			className={cn(
				"flex min-h-9 flex-wrap items-center gap-(--space-2)",
				className,
			)}
		>
			<p aria-live="polite" className="mr-auto text-sm text-muted-foreground">
				{markHint(marked)}
			</p>
			{marked === undefined ? (
				<Button
					ref={startButton}
					type="button"
					variant="outline"
					size={size}
					onClick={() => swap(marks.start, cancelButton)}
				>
					Marcar locais
				</Button>
			) : (
				<>
					{marked.length > 0 && (
						<Button
							ref={disciplinesButton}
							type="button"
							size={size}
							disabled={!batch.ready}
							onClick={() => setBatchOpen(true)}
						>
							<SlidersHorizontal aria-hidden="true" />
							Disciplinas
						</Button>
					)}
					<Button
						ref={cancelButton}
						type="button"
						variant="ghost"
						size={size}
						onClick={() => swap(marks.cancel, startButton)}
					>
						Cancelar
					</Button>
				</>
			)}
			{batchOpen && marked && (
				<DraftBatch
					draft={batch.draft}
					edit={editFromBatch}
					disciplines={batch.disciplines}
					marked={marked}
					onClose={() => setBatchOpen(false)}
					returnFocus={() => disciplinesButton.current ?? cancelButton.current}
				/>
			)}
		</div>
	);
}

function Failures({ failed, names }: StructureSubmit["failures"]) {
	return (
		<>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>{CREATE_FAILED}</AlertDescription>
				</Alert>
			)}
			{names !== undefined && (
				<Alert variant="destructive">
					<AlertDescription>{nameTakenText(names)}</AlertDescription>
				</Alert>
			)}
		</>
	);
}

const CREATE_FAILED =
	"Não foi possível criar a estrutura.\nNada foi salvo.\nConfira sua conexão e tente de novo.";

export const PREVIEW_HELP =
	"A estrutura também se ajusta na configuração da obra.\nAté criar, o rascunho fica guardado, mesmo se a página for atualizada.";

const EXTEND_NOTE =
	"Nada é salvo antes de adicionar.\nDepois, tudo se ajusta na fachada e na configuração.\nO rascunho fica guardado até lá, mesmo se a página for atualizada.";

function Note({ extending }: { extending: boolean }) {
	if (extending)
		return (
			<p className="text-sm text-muted-foreground">
				<TextLines>{EXTEND_NOTE}</TextLines>
			</p>
		);
	return (
		<p className="text-sm text-muted-foreground">
			Depois de criar, tudo se ajusta na fachada.
		</p>
	);
}

function PreviewBody({
	plan,
	facts,
	extending,
}: Pick<PreviewPanelProps, "plan" | "facts" | "extending">) {
	const { preview, balance, mode } = plan;
	const heading = extending
		? `${facts?.named ? facts.name : "A obra"} ganha ${plural(preview.counts.floors, "andar", "andares")} e ${plural(preview.counts.units, "unidade", "unidades")}`
		: undefined;
	return (
		<>
			<PreviewSummary plan={preview} heading={heading} />
			<ReserveBox plan={preview} balance={balance} mode={mode} />
			<UntypedAlert plan={preview} />
		</>
	);
}

function PreviewStep({
	plan,
	facts,
	extending,
	failures,
	checks,
	goToField,
	marks,
	batch,
}: Omit<PreviewPanelProps, "blocker" | "createButton">) {
	return (
		<>
			<PreviewBody plan={plan} facts={facts} extending={extending} />
			{!plan.tooLarge && (
				<div className="grid gap-(--space-2)">
					<MarkBar
						marks={marks}
						batch={batch}
						compact={false}
						className="sticky top-0 z-20 bg-background py-(--space-1) in-data-tour-running:static"
					/>
					<PreviewTowers
						plan={plan.preview}
						extending={extending}
						cells={previewCells(checks, marks)}
					/>
				</div>
			)}
			<Failures {...failures} />
			<Note extending={extending} />
			<CheckDialog
				check={checks.current}
				onClose={checks.close}
				goToField={goToField}
				extending={extending}
			/>
		</>
	);
}

function PreviewAside({
	plan,
	facts,
	extending,
	failures,
	blocker,
	createButton,
	checks,
	goToField,
	marks,
	batch,
}: PreviewPanelProps) {
	const checking = checks.current !== undefined;
	const previewTitle = (
		<h2
			id={PREVIEW_TITLE_ID}
			tabIndex={-1}
			className="text-lg font-semibold tracking-tight outline-none"
		>
			Prévia
		</h2>
	);
	return (
		<aside
			id={PREVIEW_ID}
			data-tour="preview"
			aria-label={checking ? "Conferência" : "Prévia"}
			className="sticky top-6 rounded-xl bg-card shadow-(--ring-hairline)"
		>
			<div
				inert={checking}
				className={cn(
					"flex max-h-[calc(100dvh-48px)] flex-col gap-(--space-4) overflow-y-auto rounded-xl p-(--space-5)",
					checking && "invisible",
				)}
			>
				{extending ? (
					previewTitle
				) : (
					<HelpTip section="Prévia" title={previewTitle}>
						{PREVIEW_HELP}
					</HelpTip>
				)}
				<PreviewBody plan={plan} facts={facts} extending={extending} />
				<Failures {...failures} />
				{blocker}
				{createButton}
				<Note extending={extending} />
				<div className="flex min-h-45 flex-1 flex-col">
					<div className="min-h-0 flex-1 scroll-pt-11 overflow-y-auto border-t border-border pr-1">
						{!plan.tooLarge && (
							<>
								<MarkBar
									marks={marks}
									batch={batch}
									compact
									className="sticky top-0 z-10 bg-card py-(--space-1)"
								/>
								<PreviewTowers
									plan={plan.preview}
									extending={extending}
									cells={previewCells(checks, marks)}
								/>
							</>
						)}
					</div>
				</div>
			</div>
			{checks.current && (
				<CheckAside
					check={checks.current}
					onClose={checks.close}
					goToField={goToField}
					extending={extending}
				/>
			)}
		</aside>
	);
}

export function PreviewPanel({
	layout,
	...props
}: PreviewPanelProps & { layout: "step" | "aside" }) {
	return layout === "aside" ? (
		<PreviewAside {...props} />
	) : (
		<PreviewStep {...props} />
	);
}
