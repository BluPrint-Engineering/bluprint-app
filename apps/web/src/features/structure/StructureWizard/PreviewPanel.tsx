import { Alert, AlertDescription } from "@/components/ui/alert";
import { plural } from "../plural";
import { nameTakenText } from "../reserveText";
import {
	PreviewSummary,
	PreviewTowers,
	ReserveBox,
	UntypedAlert,
} from "./Preview";
import type { ExtendFacts } from "./towerNow";
import type { PlanState } from "./usePlanPreview";
import type { StructureSubmit } from "./useStructureSubmit";

export interface PreviewPanelProps {
	plan: PlanState;
	facts: ExtendFacts | undefined;
	extending: boolean;
	failures: StructureSubmit["failures"];
	blocker: React.ReactNode;
	createButton: React.ReactNode;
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
			ajusta na fachada{extending ? " e na configuração" : ""}. O rascunho fica
			guardado até lá, mesmo se a página for atualizada.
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
}: Pick<PreviewPanelProps, "plan" | "facts" | "extending" | "failures">) {
	return (
		<>
			<PreviewBody plan={plan} facts={facts} extending={extending} />
			{!plan.tooLarge && (
				<PreviewTowers plan={plan.preview} extending={extending} />
			)}
			<Failures {...failures} />
			<Note extending={extending} />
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
}: PreviewPanelProps) {
	return (
		<aside
			aria-label="Prévia"
			className="sticky top-6 rounded-xl bg-card shadow-(--ring-hairline)"
		>
			<div className="flex max-h-[calc(100dvh-48px)] flex-col gap-(--space-4) overflow-y-auto rounded-xl p-(--space-5)">
				<h2 className="text-lg font-semibold tracking-tight">Prévia</h2>
				<PreviewBody plan={plan} facts={facts} extending={extending} />
				<Failures {...failures} />
				{blocker}
				{createButton}
				<Note extending={extending} />
				<div className="grid h-45 basis-[content]">
					<div className="min-h-0 overflow-y-auto border-t border-border pt-(--space-4) pr-1">
						{!plan.tooLarge && (
							<PreviewTowers plan={plan.preview} extending={extending} />
						)}
					</div>
				</div>
			</div>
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
