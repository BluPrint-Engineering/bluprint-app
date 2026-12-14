import type { Discipline, LocationDetail, Structure } from "@bluprint/shared";
import { Check } from "lucide-react";
import { useId } from "react";
import { FormDialog } from "../../components/FormDialog";
import {
	BATCH_HELP,
	BATCH_PENDING,
	BATCH_TITLE,
	batchApplyLabel,
} from "../disciplinesText";
import { NewDisciplineDialog } from "../NewDisciplineDialog";
import { BatchDisciplinesSection } from "./BatchDisciplinesSection";
import { BatchProblemAlert } from "./BatchProblemAlert";
import { LocationBatchWhere } from "./LocationBatchWhere";
import { useApplyBatch } from "./useApplyBatch";
import { useLocationBatchDisciplines } from "./useLocationBatchDisciplines";
import { useLocationBatchPlace } from "./useLocationBatchPlace";

export function DisciplineBatchDialog({
	projectId,
	structure,
	catalog,
	from,
	onClose,
	returnFocus,
}: {
	projectId: string;
	structure: Structure;
	catalog: readonly Discipline[];
	from: LocationDetail;
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const formId = useId();
	const place = useLocationBatchPlace(structure, from);
	const disciplines = useLocationBatchDisciplines({
		projectId,
		catalog,
		towerId: place.tower?.id,
		targetIds: place.targetIds,
		from,
	});
	const { problem, pending, send } = useApplyBatch(projectId, onClose);
	const { reading, boxes, focus } = disciplines;
	const count = place.targetIds.length;
	const changes = boxes.on.length + boxes.off.length;
	const ready = reading.status === "ready" && count > 0 && changes > 0;

	function submit() {
		const { target } = place;
		if (!target || !ready) return;
		void send({ target, on: boxes.on, off: boxes.off });
	}

	return (
		<>
			<FormDialog
				title={BATCH_TITLE}
				help={BATCH_HELP}
				submitLabel={batchApplyLabel(count)}
				SubmitIcon={Check}
				pendingLabel={BATCH_PENDING}
				pending={pending}
				submitDisabled={!ready}
				formId={formId}
				onSubmit={submit}
				onClose={onClose}
				returnFocus={returnFocus}
			>
				{problem && <BatchProblemAlert problem={problem} />}
				<LocationBatchWhere
					formId={formId}
					place={place}
					ownName={from.name}
					disabled={pending}
				/>
				<BatchDisciplinesSection
					ref={disciplines.section}
					rows={boxes.rows}
					reading={reading.status}
					onRetry={() => {
						focus.beforeRetry();
						reading.retry();
					}}
					disabled={pending}
					onToggle={boxes.toggle}
					atLimit={disciplines.atLimit}
					onNew={() => disciplines.setCreating(true)}
					newRef={disciplines.newButton}
				/>
			</FormDialog>
			{disciplines.creating && (
				<NewDisciplineDialog
					existing={disciplines.known}
					onCreate={disciplines.create}
					onClose={() => disciplines.setCreating(false)}
					returnFocus={focus.backFromCreation}
				/>
			)}
		</>
	);
}
