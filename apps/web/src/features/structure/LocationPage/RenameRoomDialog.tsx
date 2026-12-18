import {
	ROOM_NAME_MAX_LENGTH,
	type Room,
	sameRoomName,
} from "@bluprint/shared";
import { useId, useState } from "react";
import { toast } from "sonner";
import { FormDialog } from "@/components/FormDialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { isProjectDelivered } from "../../projects/api";
import { isRoomGone, isRoomNameTaken } from "../api/errors";
import { useRenameRoomMutation } from "../api/rooms";
import { holderText } from "./holderText";
import { type RoomHolder, roomNameError, roomNameTakenText } from "./roomNames";

export function RenameRoomDialog({
	projectId,
	locationId,
	holder,
	room,
	rooms,
	onClose,
	returnFocus,
}: {
	projectId: string;
	locationId: string;
	holder: RoomHolder;
	room: Room;
	rooms: Room[];
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const fieldId = useId();
	const rename = useRenameRoomMutation(projectId, locationId);
	const restored = useSessionDraft("rename-room", (variables) => {
		if (typeof variables !== "object" || variables === null) return undefined;
		if (!("roomId" in variables) || !("name" in variables)) return undefined;
		if (variables.roomId !== room.id || typeof variables.name !== "string") {
			return undefined;
		}
		return variables.name;
	});
	const clearDraft = useClearSessionDraft("rename-room");
	const [name, setName] = useState(restored ?? room.name);
	const [error, setError] = useState<string>();

	function close() {
		clearDraft();
		onClose();
	}

	function submit() {
		const invalid = roomNameError(name);
		if (invalid) return setError(invalid);
		const trimmed = name.trim();
		if (trimmed === room.name) return close();
		if (
			rooms.some(
				(other) => other.id !== room.id && sameRoomName(other.name, trimmed),
			)
		)
			return setError(roomNameTakenText(holder));

		rename.mutate(
			{ roomId: room.id, name: trimmed },
			{
				onSuccess: close,
				onError: (failure) => {
					if (isRoomNameTaken(failure)) {
						setError(roomNameTakenText(holder));
					} else if (isRoomGone(failure)) {
						toast(holderText(holder).roomGone(room.name));
						close();
					} else if (isProjectDelivered(failure)) {
						close();
					}
				},
			},
		);
	}

	const failed =
		rename.isError &&
		!isRoomNameTaken(rename.error) &&
		!isRoomGone(rename.error) &&
		!isProjectDelivered(rename.error);

	return (
		<FormDialog
			title="Renomear o cômodo"
			description={
				room.typologyRoomId === null
					? "O nome novo vale em todo lugar onde o cômodo aparece."
					: "Muda só nesta unidade.\nA tipologia continua com o nome dela."
			}
			submitLabel="Salvar"
			pendingLabel="Salvando…"
			pending={rename.isPending}
			formId={fieldId}
			onSubmit={submit}
			onClose={close}
			returnFocus={returnFocus}
		>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>
						{
							"Não foi possível salvar o nome.\nConfira sua conexão e tente de novo."
						}
					</AlertDescription>
				</Alert>
			)}
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${fieldId}-name`}>Nome</FieldLabel>
				<Input
					id={`${fieldId}-name`}
					autoComplete="off"
					enterKeyHint="done"
					maxLength={ROOM_NAME_MAX_LENGTH + 20}
					value={name}
					disabled={rename.isPending}
					aria-invalid={!!error}
					onFocus={(event) => event.currentTarget.select()}
					onChange={(event) => {
						setError(undefined);
						setName(event.target.value);
					}}
				/>
				{error && <FieldError>{error}</FieldError>}
			</Field>
		</FormDialog>
	);
}
