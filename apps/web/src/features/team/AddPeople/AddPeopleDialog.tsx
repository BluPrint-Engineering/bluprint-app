import type { ProjectSummary } from "@bluprint/shared";
import { useEffect, useId, useRef } from "react";
import { FormDialog } from "@/components/FormDialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ChosenPerson, TeamAdditionDraft } from "../api";
import {
	ADD_FAILED,
	ADD_FAILED_DETAIL,
	ADD_PEOPLE,
	ADDING,
	REFUSAL_TEXT,
	RETRY,
	submitText,
} from "./addPeopleText";
import { ChosenPeople } from "./ChosenPeople";
import { PeopleField } from "./PeopleField";
import { ProjectChecks } from "./ProjectChecks";
import { useAddPeopleForm } from "./useAddPeopleForm";

export type AddPeopleSource =
	| { kind: "team"; project: ProjectSummary }
	| { kind: "people-list" | "people-empty" }
	| { kind: "person"; person: ChosenPerson };

export function AddPeopleDialog({
	source,
	viewerId,
	restored,
	onClose,
	returnFocus,
}: {
	source: AddPeopleSource;
	viewerId: string;
	restored: TeamAdditionDraft | undefined;
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const formId = useId();
	const fixedRole = source.kind === "team" && source.project.role !== "admin";
	const form = useAddPeopleForm({ source, fixedRole, restored, onClose });
	const count = form.rows.length;
	const retry = form.failed && form.refusal === undefined;
	const outcome = useRef<HTMLDivElement>(null);
	const outcomeShown = form.summary !== undefined || form.failed;

	useEffect(() => {
		if (outcomeShown) outcome.current?.scrollIntoView?.({ block: "nearest" });
	}, [outcomeShown]);

	return (
		<FormDialog
			title={ADD_PEOPLE}
			submitLabel={retry ? RETRY : submitText(count)}
			pendingLabel={ADDING}
			pending={form.pending}
			submitDisabled={count === 0}
			formId={formId}
			onSubmit={form.submit}
			onClose={form.close}
			returnFocus={returnFocus}
		>
			<PeopleField
				fixedRole={fixedRole}
				disabled={form.pending}
				rules={{
					viewerId,
					chosen: form.chosenKeys,
					onEveryProject: form.onEveryProject,
					onPick: form.pickPerson,
					onInvite: form.pickInvite,
				}}
			>
				<ChosenPeople
					rows={form.rows}
					fixedRole={fixedRole}
					alreadyMember={form.alreadyMember}
					disabled={form.pending}
					onRole={form.setRole}
					onRemove={form.remove}
				/>
			</PeopleField>
			<ProjectChecks
				reading={form.reading}
				marked={form.marked}
				missing={form.missingProject}
				fixedRole={fixedRole}
				disabled={form.pending}
				onToggle={form.toggleProject}
			/>
			{outcomeShown && (
				<div
					ref={outcome}
					className="grid scroll-mb-(--space-5) gap-(--space-4)"
				>
					{form.summary && (
						<Alert variant={form.summary.failed ? "destructive" : "default"}>
							<AlertDescription>{form.summary.text}</AlertDescription>
						</Alert>
					)}
					{form.failed && (
						<Alert variant="destructive">
							<AlertTitle>{ADD_FAILED}</AlertTitle>
							<AlertDescription>
								{form.refusal ? REFUSAL_TEXT[form.refusal] : ADD_FAILED_DETAIL}
							</AlertDescription>
						</Alert>
					)}
				</div>
			)}
		</FormDialog>
	);
}
