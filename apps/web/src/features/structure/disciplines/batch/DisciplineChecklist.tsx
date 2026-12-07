import { Plus } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { CheckRow } from "../../components/CheckRow";
import {
	BATCH_READ_FAILED,
	BATCH_READING,
	BATCH_TOUCH_NOTE,
	GENERAL_NOTE,
} from "../disciplinesText";
import { DISCIPLINE_LIMIT_TEXT } from "../NewDisciplineDialog";
import type { TargetReading } from "./useTargetDisciplines";

export interface ChecklistRow {
	id: string;
	name: string;
	checked: boolean | "indeterminate";
	detail?: string | undefined;
}

export function DisciplineChecklist({
	label,
	rows,
	reading = "ready",
	onRetry,
	onToggle,
	atLimit,
	onNew,
	newRef,
	disabled = false,
}: {
	label: string;
	rows: readonly ChecklistRow[];
	reading?: TargetReading;
	onRetry?: () => void;
	onToggle: (disciplineId: string) => void;
	atLimit: boolean;
	onNew: () => void;
	newRef?: Ref<HTMLButtonElement>;
	disabled?: boolean;
}) {
	if (reading === "reading") {
		return (
			<p
				role="status"
				tabIndex={-1}
				className="text-sm text-muted-foreground outline-none"
			>
				{BATCH_READING}
			</p>
		);
	}
	if (reading === "failed") {
		return (
			<div className="grid gap-(--space-3)">
				<p className="text-sm text-pretty text-muted-foreground">
					{BATCH_READ_FAILED}
				</p>
				<Button
					type="button"
					variant="outline"
					size="lg"
					className="max-md:w-full md:justify-self-start"
					onClick={onRetry}
				>
					Tentar de novo
				</Button>
			</div>
		);
	}
	return (
		<div className="grid gap-(--space-3)">
			<ul
				aria-label={label}
				className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)"
			>
				{rows.map(({ id, name, checked, detail }) => (
					<CheckRow
						key={id}
						checked={checked}
						detail={detail}
						disabled={disabled}
						onCheckedChange={() => onToggle(id)}
					>
						{name}
					</CheckRow>
				))}
			</ul>
			<p className="text-sm text-pretty text-muted-foreground">
				{BATCH_TOUCH_NOTE}
			</p>
			{atLimit ? (
				<p className="text-sm text-pretty text-muted-foreground">
					{DISCIPLINE_LIMIT_TEXT}
				</p>
			) : (
				<Button
					ref={newRef}
					type="button"
					variant="ghost"
					size="lg"
					disabled={disabled}
					className="text-primary max-md:w-full md:justify-self-start"
					onClick={onNew}
				>
					<Plus aria-hidden="true" />
					Nova disciplina
				</Button>
			)}
			<p className="text-sm text-pretty text-muted-foreground">
				{GENERAL_NOTE}
			</p>
		</div>
	);
}
