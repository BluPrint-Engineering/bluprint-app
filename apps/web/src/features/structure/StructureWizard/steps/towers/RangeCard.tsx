import { CircleAlert, X } from "lucide-react";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
	type Numbering,
	type RangeDraft,
	type RangeField,
	rangeOverlap,
	readRange,
} from "../../draft/floorRanges";
import type { Edit } from "../../draft/useWizardDraft";
import { withoutRange, withRange } from "../../draft/wizardDraftEdits";
import {
	type DraftErrors,
	rangeFieldId,
	rangeOverlapId,
} from "../../draft/wizardDraftValidation";
import { FOCUS_CARD } from "../fieldStyles";
import { CheckField } from "./CheckField";
import { RangeInput } from "./RangeInput";
import { rangeLine } from "./rangeLine";

export const rangeCardId = (key: string) => `${key}-card`;

function RangeFields({
	range,
	numbering,
	extending,
	overlapId,
	errorOf,
	set,
	onCommit,
}: {
	range: RangeDraft;
	numbering: Numbering;
	extending: boolean;
	overlapId: string | undefined;
	errorOf: (field: RangeField) => string | undefined;
	set: (field: RangeField, value: string) => void;
	onCommit: () => void;
}) {
	return (
		<div className="grid grid-cols-2 items-start gap-(--space-3) md:grid-cols-[1fr_1fr_2fr]">
			<RangeInput
				id={rangeFieldId(range.key, "first")}
				label={extending ? "Do andar" : "Primeiro andar"}
				value={range.first}
				error={errorOf("first")}
				describedBy={overlapId}
				numeric
				onChange={(value) => set("first", value)}
				onBlur={onCommit}
			/>
			<RangeInput
				id={rangeFieldId(range.key, "last")}
				label="Último andar"
				value={range.last}
				error={errorOf("last")}
				numeric
				onChange={(value) => set("last", value)}
				onBlur={onCommit}
			/>
			{!range.noUnits && (
				<RangeInput
					id={rangeFieldId(range.key, "finals")}
					label="Finais"
					value={range.finals}
					error={errorOf("finals")}
					placeholder={numbering === "letters" ? "Ex.: A, B" : "Ex.: 01, 02"}
					help="Separe os finais com vírgula e espaço."
					numeric={false}
					onChange={(value) => set("finals", value)}
					onBlur={onCommit}
					className="col-span-2 md:col-span-1"
					tour="finals"
				/>
			)}
		</div>
	);
}

function RangeSummary({
	range,
	numbering,
	overlap,
	overlapId,
}: {
	range: RangeDraft;
	numbering: Numbering;
	overlap: string | undefined;
	overlapId: string;
}) {
	const read = readRange(range, numbering);
	if (overlap !== undefined) {
		return (
			<p
				id={overlapId}
				className="flex gap-(--space-1) text-sm text-destructive"
			>
				<CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<TextLines>{overlap}</TextLines>
			</p>
		);
	}
	if (read) return <p className="text-sm font-medium">{rangeLine(read)}</p>;
	return (
		<p className="text-sm text-muted-foreground">
			Preencha a faixa para ver as unidades.
		</p>
	);
}

export function RangeCard({
	range,
	ranges,
	number,
	tower,
	numbering,
	extending,
	errors,
	edit,
	onCommit,
}: {
	range: RangeDraft;
	ranges: RangeDraft[];
	number: number;
	tower: number;
	numbering: Numbering;
	extending: boolean;
	errors: DraftErrors;
	edit: Edit;
	onCommit: () => void;
}) {
	const set = (field: RangeField, value: string) =>
		edit(
			(draft) => withRange(draft, tower, range.key, { [field]: value }),
			rangeFieldId(range.key, field),
			{ typing: true },
		);
	const errorOf = (field: RangeField) => errors[rangeFieldId(range.key, field)];
	const overlap = rangeOverlap(ranges, number - 1);
	const overlapId = rangeOverlapId(range.key);
	const invalid =
		overlap !== undefined ||
		(["first", "last", "finals"] as const).some(
			(field) =>
				errorOf(field) !== undefined && (field !== "finals" || !range.noUnits),
		);
	const titleId = `${range.key}-title`;

	return (
		<section
			id={rangeCardId(range.key)}
			data-tour="range"
			tabIndex={-1}
			aria-labelledby={titleId}
			className={cn(
				"grid gap-(--space-3) rounded-lg p-(--space-3) shadow-(--ring-hairline)",
				FOCUS_CARD,
				invalid && "shadow-[inset_0_0_0_1px_var(--destructive)]",
			)}
		>
			<div className="flex min-h-(--tap-min) items-center justify-between gap-(--space-2)">
				<h4 id={titleId} className="text-sm font-semibold">
					Faixa {number}
				</h4>
				{ranges.length > 1 && (
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label={`Tirar a faixa ${number}`}
						onClick={() =>
							edit((draft) => withoutRange(draft, tower, range.key))
						}
					>
						<X className="size-5" aria-hidden="true" />
					</Button>
				)}
			</div>
			<RangeFields
				range={range}
				numbering={numbering}
				extending={extending}
				overlapId={overlap === undefined ? undefined : overlapId}
				errorOf={errorOf}
				set={set}
				onCommit={onCommit}
			/>
			<CheckField
				id={`${range.key}-no-units`}
				label="Andares sem unidades"
				description="Só áreas comuns, como um andar de lazer."
				checked={range.noUnits}
				onCheckedChange={(noUnits) =>
					edit((draft) => withRange(draft, tower, range.key, { noUnits }))
				}
			/>
			<RangeSummary
				range={range}
				numbering={numbering}
				overlap={overlap}
				overlapId={overlapId}
			/>
		</section>
	);
}
