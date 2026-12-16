import type { Contractor } from "@bluprint/shared";
import { useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { isProjectDelivered } from "@/features/projects/api";
import {
	isContractorGone,
	isContractorNameTaken,
	useCreateContractorMutation,
	useUpdateContractorMutation,
} from "../../api";
import {
	createdText,
	NAME_TAKEN_ON_SERVER,
	nameError,
	SAVED_TEXT,
} from "../contractorsText";
import { type FormTarget, restoredFor } from "./contractorTarget";

function sameSet(left: readonly string[], right: readonly string[]) {
	return left.length === right.length && left.every((id) => right.includes(id));
}

function isHandled(error: unknown) {
	return (
		isContractorNameTaken(error) ||
		isProjectDelivered(error) ||
		isContractorGone(error)
	);
}

export function useContractorForm({
	projectId,
	target,
	contractors,
	onClose,
}: {
	projectId: string;
	target: FormTarget;
	contractors: readonly Contractor[];
	onClose: () => void;
}) {
	const create = useCreateContractorMutation(projectId);
	const update = useUpdateContractorMutation(projectId);
	const draftKind =
		target.mode === "create" ? "create-contractor" : "update-contractor";
	const restored = useSessionDraft(draftKind, (variables) =>
		restoredFor(variables, target),
	);
	const clearDraft = useClearSessionDraft(draftKind);
	const editing = target.mode === "edit" ? target.contractor : undefined;
	const [name, setName] = useState(restored?.name ?? editing?.name ?? "");
	const [disciplineIds, setDisciplineIds] = useState<string[]>(
		restored?.disciplineIds ?? editing?.disciplineIds ?? [],
	);
	const [createdId, setCreatedId] = useState(restored?.createdId);
	const [error, setError] = useState<string>();
	const mutation = target.mode === "create" ? create : update;

	function close() {
		clearDraft();
		onClose();
	}

	const onError = (failure: unknown) => {
		if (isContractorNameTaken(failure)) setError(NAME_TAKEN_ON_SERVER);
		else if (isProjectDelivered(failure) || isContractorGone(failure)) close();
	};

	function saved(text: string) {
		toast.success(text);
		close();
	}

	function send(trimmed: string, existingId: string | undefined) {
		if (target.mode === "edit") {
			const variables = {
				contractorId: target.contractor.id,
				entry: target.entry,
				name: trimmed,
				disciplineIds,
			};
			return update.mutate(variables, {
				onError,
				onSuccess: () => saved(SAVED_TEXT),
			});
		}
		create.mutate(
			{
				name: trimmed,
				disciplineIds,
				...(existingId !== undefined && { createdId: existingId }),
			},
			{
				onError,
				onSuccess: (contractor) => {
					if (existingId || disciplineIds.length === 0) {
						return saved(createdText(contractor.name));
					}
					setCreatedId(contractor.id);
					send(trimmed, contractor.id);
				},
			},
		);
	}

	function submit() {
		if (mutation.isPending) return;
		const ownId = editing?.id ?? createdId;
		const invalid = nameError(
			name,
			contractors.filter(({ id }) => id !== ownId),
		);
		if (invalid) return setError(invalid);
		const trimmed = name.trim();
		if (
			editing &&
			trimmed === editing.name &&
			sameSet(disciplineIds, editing.disciplineIds)
		) {
			return close();
		}
		send(trimmed, createdId);
	}

	return {
		name,
		disciplineIds,
		error,
		failed: mutation.isError && !isHandled(mutation.error),
		pending: mutation.isPending,
		submit,
		close,
		rename: (value: string) => {
			setError(undefined);
			setName(value);
		},
		toggle: (disciplineId: string, on: boolean) =>
			setDisciplineIds((current) =>
				on
					? [...current, disciplineId]
					: current.filter((id) => id !== disciplineId),
			),
	};
}
