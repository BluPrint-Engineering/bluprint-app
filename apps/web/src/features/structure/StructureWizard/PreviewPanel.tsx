import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { plural } from "../plural";
import { nameTakenText } from "../reserveText";
import { CheckAside, CheckDialog } from "./check/CheckPanel";
import type { LocationChecks } from "./check/useLocationCheck";
import type { CellActions } from "./PlanFacade";
import {
	PreviewSummary,
	PreviewTowers,
	ReserveBox,
	UntypedAlert,
} from "./Preview";
import type { ExtendFacts } from "./towerNow";
import type { GoToField } from "./useGoToField";
import type { PlanState } from "./usePlanPreview";
import type { StructureSubmit } from "./useStructureSubmit";

export interface PreviewPanelProps {
	plan: PlanState;
	facts: ExtendFacts | undefined;
	extending: boolean;
	failures: StructureSubmit["failures"];
	blocker: React.ReactNode;
	createButton: React.ReactNode;
	checks: LocationChecks;
	goToField: GoToField;
}

const cellsOf = (checks: LocationChecks): CellActions => ({
	onPress: checks.open,
	typologyName: checks.typologyName,
});

function TapHint({ className }: { className?: string }) {
	return (
		<p
			className={cn(
				"flex min-h-9 items-center text-sm text-muted-foreground",
				className,
			)}
		>
			Toque para conferir.
		</p>
	);
}

function Failures({ failed, names }: StructureSubmit["failures"]) {
	return (
		<>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>
						Não foi possível criar a estrutura. Confira sua conexão e tente de
						novo. Nada foi salvo.
					</AlertDescription>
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

function Note({ extending }: { extending: boolean }) {
	return (
		<p className="text-sm text-muted-foreground">
			Nada é salvo antes de {extending ? "adicionar" : "criar"}. Depois, tudo se
			ajusta na fachada e na configuração. O rascunho fica guardado até lá,
			mesmo se a página for atualizada.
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
}: Pick<
	PreviewPanelProps,
	"plan" | "facts" | "extending" | "failures" | "checks" | "goToField"
>) {
	return (
		<>
			<PreviewBody plan={plan} facts={facts} extending={extending} />
			{!plan.tooLarge && (
				<div className="grid gap-(--space-2)">
					<TapHint />
					<PreviewTowers
						plan={plan.preview}
						extending={extending}
						cells={cellsOf(checks)}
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
}: PreviewPanelProps) {
	const checking = checks.current !== undefined;
	return (
		<aside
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
				<h2 className="text-lg font-semibold tracking-tight">Prévia</h2>
				<PreviewBody plan={plan} facts={facts} extending={extending} />
				<Failures {...failures} />
				{blocker}
				{createButton}
				<Note extending={extending} />
				<div className="grid h-45 basis-[content]">
					<div className="min-h-0 scroll-pt-9 overflow-y-auto border-t border-border pr-1">
						{!plan.tooLarge && (
							<>
								<TapHint className="sticky top-0 z-10 bg-card" />
								<PreviewTowers
									plan={plan.preview}
									extending={extending}
									cells={cellsOf(checks)}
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
