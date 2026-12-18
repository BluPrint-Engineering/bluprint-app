import { CircleAlert } from "lucide-react";
import { TextLines } from "@/components/TextLines";
import type { UploadProblem } from "./openedFile";
import { formatMegabytes, PLAN_FILE_MAX_MB } from "./planFile";

export function problemText(problem: UploadProblem): string {
	switch (problem.kind) {
		case "type":
			return problem.pdfAllowed
				? "Escolha um PNG, JPEG ou PDF."
				: "Escolha um PNG ou JPEG.";
		case "size":
			return `O arquivo tem ${formatMegabytes(problem.bytes)} MB.\nO limite é ${PLAN_FILE_MAX_MB} MB.`;
		case "image":
			return "Não deu para abrir esta imagem.\nEscolha outro arquivo.";
		case "pdf":
			switch (problem.problem) {
				case "password":
					return "Este PDF tem senha.\nEscolha uma cópia sem senha.";
				case "reader":
					return "Não deu para carregar o leitor de PDF.\nConfira sua conexão e escolha de novo.";
				case "unreadable":
					return "Não deu para abrir este PDF.\nEscolha outro arquivo.";
				default: {
					const _exhaustive: never = problem.problem;
					return _exhaustive;
				}
			}
		default: {
			const _exhaustive: never = problem;
			return _exhaustive;
		}
	}
}

export function ProblemLine({ problem }: { problem: UploadProblem }) {
	return (
		<p
			role="alert"
			className="flex items-start gap-(--space-2) text-sm text-destructive"
		>
			<CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			<TextLines>{problemText(problem)}</TextLines>
		</p>
	);
}
