import { sameRoomName, type Typology } from "@bluprint/shared";
import { useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { uuidV7 } from "@/lib/uuidV7";
import { isProjectDelivered } from "../../../projects/api";
import {
	isTypologyChanged,
	isTypologyGone,
	typologyNamesTakenOf,
} from "../../api/errors";
import {
	useCreateTypologyMutation,
	useTypologyNow,
	useUpdateTypologyMutation,
} from "../../api/typologies";
import {
	TYPOLOGY_NAME_TAKEN_TEXT,
	typologyNameError,
} from "../../components/typologyNames";
import { type NameDialogTarget, restoredName } from "./typologyNameTarget";
import { deletedByOtherText } from "./typologySaveText";

function isUnhandled(error: unknown) {
	return (
		!typologyNamesTakenOf(error) &&
		!isProjectDelivered(error) &&
		!isTypologyChanged(error) &&
		!isTypologyGone(error)
	);
}

export function useTypologyNameForm({
	projectId,
	target,
	typologies,
	onClose,
	onCreated,
}: {
	projectId: string;
	target: NameDialogTarget;
	typologies: Typology[];
	onClose: () => void;
	onCreated: (typology: Typology) => void;
}) {
	const create = useCreateTypologyMutation(projectId);
	const update = useUpdateTypologyMutation(projectId, (gone) =>
		toast(deletedByOtherText(gone)),
	);
	const now = useTypologyNow(projectId);
	const [newId] = useState(uuidV7);
	const draftKind =
		target.mode === "create" ? "create-typology" : "update-typology";
	const restored = useSessionDraft(draftKind, (variables) =>
		restoredName(variables, target),
	);
	const clearDraft = useClearSessionDraft(draftKind);
	const live =
		target.mode === "rename"
			? (typologies.find(({ id }) => id === target.typology.id) ??
				target.typology)
			: undefined;
	const current = live?.name ?? "";
	const [name, setName] = useState(restored?.name ?? current);
	const [version, setVersion] = useState(
		restored?.version ??
			(target.mode === "rename" ? target.typology.version : 0),
	);
	const [changed, setChanged] = useState(false);
	const [error, setError] = useState<string>();
	const mutation = target.mode === "create" ? create : update;

	function close() {
		clearDraft();
		onClose();
	}

	function mutate(trimmed: string) {
		const handlers = {
			onError: (failure: unknown) => {
				if (typologyNamesTakenOf(failure)) {
					setError(TYPOLOGY_NAME_TAKEN_TEXT);
				} else if (isProjectDelivered(failure) || isTypologyGone(failure)) {
					close();
				} else if (isTypologyChanged(failure) && target.mode === "rename") {
					const latest = now(target.typology.id);
					if (!latest || sameRoomName(latest.name, trimmed)) return close();
					setVersion(latest.version);
					setChanged(true);
				}
			},
		};
		if (target.mode === "create") {
			create.mutate(
				{
					id: newId,
					name: trimmed,
					locationType: target.locationType,
					rooms: [],
				},
				{
					...handlers,
					onSuccess: (created) => {
						onCreated(created);
						close();
					},
				},
			);
		} else {
			update.mutate(
				{ typologyId: target.typology.id, version, name: trimmed },
				{ ...handlers, onSuccess: close },
			);
		}
	}

	function submit() {
		const invalid = typologyNameError(name);
		if (invalid) return setError(invalid);
		const trimmed = name.trim();
		if (target.mode === "rename" && trimmed === current && !mutation.isError) {
			return close();
		}
		if (
			typologies.some(
				(item) =>
					(target.mode !== "rename" || item.id !== target.typology.id) &&
					sameRoomName(item.name, trimmed),
			)
		)
			return setError(TYPOLOGY_NAME_TAKEN_TEXT);

		setChanged(false);
		mutate(trimmed);
	}

	return {
		name,
		error,
		changed,
		live,
		failed: mutation.isError && isUnhandled(mutation.error),
		pending: mutation.isPending,
		submit,
		close,
		rename: (value: string) => {
			setError(undefined);
			setName(value);
		},
	};
}
