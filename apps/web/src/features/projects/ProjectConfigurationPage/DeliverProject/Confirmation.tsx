import type { Ref } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";

const DELIVER_FAILED =
	"Não foi possível entregar a obra.\nConfira sua conexão e tente de novo.";

export function Confirmation({
	checkboxRef,
	id,
	acknowledged,
	sending,
	failed,
	onAcknowledge,
}: {
	checkboxRef: Ref<HTMLButtonElement>;
	id: string;
	acknowledged: boolean;
	sending: boolean;
	failed: boolean;
	onAcknowledge: (acknowledged: boolean) => void;
}) {
	return (
		<div className="grid gap-(--space-4)">
			<Field orientation="horizontal" className="items-start gap-(--space-3)">
				<Checkbox
					ref={checkboxRef}
					id={id}
					checked={acknowledged}
					disabled={sending}
					className="mt-0.5"
					onCheckedChange={(checked) => onAcknowledge(checked === true)}
				/>
				<FieldLabel htmlFor={id} className="text-sm">
					Entendi que a obra não poderá ser reaberta.
				</FieldLabel>
			</Field>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>{DELIVER_FAILED}</AlertDescription>
				</Alert>
			)}
		</div>
	);
}
