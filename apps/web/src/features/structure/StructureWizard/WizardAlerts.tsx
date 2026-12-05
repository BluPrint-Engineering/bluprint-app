import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
	CheckingStatus,
	StaleDraftAlert,
	UncertainAlert,
} from "./submit/AttemptAlerts";
import type { Submission } from "./submit/useAttempt";
import type { StructureSubmit } from "./submit/useStructureSubmit";

export function WizardAlerts({
	restored,
	stale,
	extending,
	submission,
	submit,
	onDiscard,
	onReopen,
}: {
	restored: boolean;
	stale: boolean;
	extending: boolean;
	submission: Submission;
	submit: StructureSubmit;
	onDiscard: () => void;
	onReopen: () => void;
}) {
	return (
		<>
			{restored && !stale && (
				<Alert>
					<AlertTitle>Rascunho restaurado</AlertTitle>
					<AlertDescription>
						O que você montou continua aqui até{" "}
						{extending ? "adicionar os andares" : "criar a estrutura"} ou
						descartar.{" "}
						<button type="button" className="underline" onClick={onDiscard}>
							Descartar rascunho
						</button>
					</AlertDescription>
				</Alert>
			)}
			{stale && (
				<StaleDraftAlert
					waiting={submission === "sending" || submission === "checking"}
					onLoad={onReopen}
				/>
			)}
			{!stale && submit.openingCheck && submission === "checking" && (
				<CheckingStatus extending={extending} />
			)}
			{!stale &&
				(submission === "uncertain" ||
					(submission === "checking" && !submit.openingCheck)) && (
					<UncertainAlert
						checking={
							submission === "checking" ? submit.checkAction : undefined
						}
						noConnection={submit.connectionMessage}
						onRetry={() => void submit.checkAttempt("retry")}
						onEdit={() => void submit.checkAttempt("edit")}
					/>
				)}
		</>
	);
}
