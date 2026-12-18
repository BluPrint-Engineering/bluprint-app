import { useId } from "react";
import { TextLines } from "@/components/TextLines";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const SCOPES = [
	{
		value: "everywhere",
		label: "Em todas as unidades e áreas comuns",
		description: "Inclusive nas novas.",
	},
	{
		value: "where-on",
		label: "Só onde for ligada",
		description: "Desligada até você ligar em cada local ou em lote.",
		descriptionHere:
			"Já nasce ligada aqui.\nNos outros locais, só quando você ligar.",
	},
] as const;

export type Scope = (typeof SCOPES)[number]["value"];

export function DisciplineScopeField({
	formId,
	value,
	disabled,
	turnedOnHere = false,
	onChange,
}: {
	formId: string;
	value: Scope | undefined;
	disabled: boolean;
	turnedOnHere?: boolean;
	onChange: (scope: Scope) => void;
}) {
	const legendId = useId();
	return (
		<div className="grid gap-(--space-2)">
			<span id={legendId} className="text-sm font-medium">
				Onde se aplica
			</span>
			<RadioGroup
				aria-labelledby={legendId}
				aria-required="true"
				className="gap-(--space-2)"
				value={value ?? ""}
				disabled={disabled}
				onValueChange={(next) => {
					if (next === "everywhere" || next === "where-on") onChange(next);
				}}
			>
				{SCOPES.map((option) => (
					<RadioGroupItem
						key={option.value}
						value={option.value}
						aria-labelledby={`${formId}-${option.value}`}
						aria-describedby={`${formId}-${option.value}-description`}
						className="items-start rounded-lg border border-border bg-card py-(--space-3) hover:bg-muted data-[state=checked]:border-primary data-[state=checked]:bg-accent"
					>
						<span className="grid gap-(--space-1)">
							<span
								id={`${formId}-${option.value}`}
								className="text-base font-medium"
							>
								{option.label}
							</span>
							<span
								id={`${formId}-${option.value}-description`}
								className="text-sm text-muted-foreground"
							>
								<TextLines>
									{turnedOnHere && "descriptionHere" in option
										? option.descriptionHere
										: option.description}
								</TextLines>
							</span>
						</span>
					</RadioGroupItem>
				))}
			</RadioGroup>
		</div>
	);
}
