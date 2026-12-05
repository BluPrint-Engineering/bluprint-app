import { sameRoomName, type Typology } from "@bluprint/shared";
import { useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { uuidV7 } from "@/lib/uuidV7";
import { isProjectDelivered } from "../../../projects/api";
import {
	isTypologyChanged,
	isTypologyGone,
	roomNamesTakenOf,
} from "../../api/errors";
import { useRoomNames } from "../../api/rooms";
import {
	useTypologyNow,
	useUpdateTypologyMutation,
} from "../../api/typologies";
import { type DraftRoom, restoredEdit, sameRooms } from "./typologyEditorDraft";
import { deletedByOtherText, savedText } from "./typologySaveText";

export function useTypologyEdit(
	projectId: string,
	typology: Typology,
	onClose: () => void,
) {
	const update = useUpdateTypologyMutation(projectId, (gone) =>
		toast(deletedByOtherText(gone)),
	);
	const now = useTypologyNow(projectId);
	const restored = useSessionDraft("update-typology", (variables) =>
		restoredEdit(variables, typology.id),
	);
	const clearDraft = useClearSessionDraft("update-typology");
	const [rooms, setRooms] = useState<DraftRoom[]>(
		restored?.rooms ?? typology.rooms,
	);
	const [version, setVersion] = useState(restored?.version ?? typology.version);
	const [changed, setChanged] = useState(false);
	const usedNames = useRoomNames(projectId);
	const failure =
		update.isError &&
		!isProjectDelivered(update.error) &&
		!isTypologyChanged(update.error) &&
		!isTypologyGone(update.error)
			? update.error
			: undefined;
	const roomsTaken = failure && roomNamesTakenOf(failure);

	function addRoom(name: string) {
		const taken = typology.rooms.find((room) => sameRoomName(room.name, name));
		const brought = taken && !rooms.some((room) => room.id === taken.id);
		setRooms((current) => [
			...current,
			brought ? taken : { id: uuidV7(), name },
		]);
	}

	function cancel() {
		clearDraft();
		onClose();
	}

	function seeCurrent() {
		update.reset();
		setChanged(false);
		setRooms(typology.rooms);
	}

	function save() {
		if (!update.isError && sameRooms(rooms, typology.rooms)) return cancel();
		setChanged(false);
		update.mutate(
			{ typologyId: typology.id, version, rooms },
			{
				onSuccess: ({ updatedLocationCount }) => {
					toast.success(savedText(typology, updatedLocationCount));
					onClose();
				},
				onError: (error) => {
					if (isTypologyGone(error)) return cancel();
					if (!isTypologyChanged(error)) return;
					const latest = now(typology.id);
					if (!latest) return;
					if (sameRooms(rooms, latest.rooms)) {
						toast.success(savedText(latest, 0));
						return cancel();
					}
					setVersion(latest.version);
					setChanged(true);
				},
			},
		);
	}

	return {
		rooms,
		setRooms,
		changed,
		usedNames,
		saving: update.isPending,
		failure,
		roomsTaken,
		retry: failure !== undefined && roomsTaken === undefined,
		addRoom,
		cancel,
		seeCurrent,
		save,
	};
}
