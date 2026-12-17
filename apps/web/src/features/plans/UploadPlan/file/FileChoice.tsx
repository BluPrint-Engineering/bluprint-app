import { FileUp, Info, Upload } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { UploadProblem } from "./openedFile";
import { ProblemLine } from "./ProblemLine";
import {
	FIRST_WEBKIT_WITH_PDF,
	type OutdatedForPdf,
	PLAN_FILE_MAX_MB,
	type PlanFileKind,
} from "./planFile";

export function FileChoice({
	outdatedForPdf,
	opening,
	problem,
	onPick,
	focusChoose = false,
}: {
	outdatedForPdf: OutdatedForPdf | null;
	opening: PlanFileKind | null;
	problem: UploadProblem | null;
	onPick: () => void;
	focusChoose?: boolean;
}) {
	const pdfAllowed = outdatedForPdf === null;
	const choose = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		if (focusChoose) choose.current?.focus();
	}, [focusChoose]);
	return (
		<section
			aria-label="Arquivo da planta"
			className="mx-auto grid w-full max-w-(--content-max) justify-items-center gap-(--space-4) rounded-xl border border-dashed border-border px-(--space-5) py-(--space-10) text-center"
		>
			<FileUp className="size-8 text-muted-foreground" aria-hidden="true" />
			<p className="text-sm text-muted-foreground">
				{pdfAllowed ? "PNG, JPEG ou PDF" : "PNG ou JPEG"} · até{" "}
				{PLAN_FILE_MAX_MB} MB
			</p>
			<Button
				ref={choose}
				type="button"
				size="lg"
				className="w-full"
				disabled={opening !== null}
				onClick={onPick}
			>
				<Upload aria-hidden="true" />
				Escolher arquivo
			</Button>
			{opening && (
				<p
					role="status"
					className="flex items-center gap-(--space-2) text-sm text-muted-foreground"
				>
					<Spinner aria-hidden="true" role="presentation" />
					{opening === "pdf" ? "Abrindo o PDF" : "Abrindo a imagem"}
				</p>
			)}
			{outdatedForPdf && (
				<p className="flex items-start gap-(--space-2) text-left text-sm text-muted-foreground">
					<Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					PDF pede {outdatedForPdf} {FIRST_WEBKIT_WITH_PDF} ou mais novo.
				</p>
			)}
			{problem && <ProblemLine problem={problem} />}
		</section>
	);
}
