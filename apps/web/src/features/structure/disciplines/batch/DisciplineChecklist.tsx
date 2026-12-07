import { Plus } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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

function SkeletonRow() {
	return (
		<li className="border-t border-border first:border-t-0">
			<div className="flex min-h-14 items-center gap-(--space-3) px-(--space-4) py-(--space-2)">
				<Skeleton className="size-4 shrink-0 rounded-[4px]" />
				<Skeleton className="h-4 w-32" />
			</div>
		</li>
	);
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
	const loading = reading === "reading";
	return (
		<div className="grid gap-(--space-3)">
			{loading && (
				<p key="reading" role="status" tabIndex={-1} className="sr-only">
					{BATCH_READING}
				</p>
			)}
			<ul
				aria-label={loading ? undefined : label}
				aria-hidden={loading || undefined}
				className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)"
			>
				{rows.map(({ id, name, checked, detail }) =>
					loading ? (
						<SkeletonRow key={id} />
					) : (
						<CheckRow
							key={id}
							checked={checked}
							detail={detail}
							disabled={disabled}
							onCheckedChange={() => onToggle(id)}
						>
							{name}
						</CheckRow>
					),
				)}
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
					ref={loading ? undefined : newRef}
					type="button"
					variant="ghost"
					size="lg"
					disabled={disabled || loading}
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
