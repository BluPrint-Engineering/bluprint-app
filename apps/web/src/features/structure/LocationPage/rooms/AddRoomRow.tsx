import { type LocationDetail, MAX_ROOMS_PER_LOCATION } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { uuidV7 } from "@/lib/uuidV7";
import { isRoomNameTaken } from "../../api/errors";
import { useAddRoomMutation, useRoomNames } from "../../api/rooms";
import { useFocusOnClose } from "../../locations/useAdding";
import { RoomSuggestField } from "../../rooms/RoomSuggestField";
import {
	type RoomHolder,
	roomLimitText,
	roomNameTakenText,
} from "../roomNames";

function closeOnEscape(
	event: KeyboardEvent<HTMLFormElement>,
	close: () => void,
	busy: boolean,
) {
	if (event.key !== "Escape" || busy) return;
	event.preventDefault();
	close();
}

export function AddRoomRow({
	projectId,
	location,
	holder,
}: {
	projectId: string;
	location: LocationDetail;
	holder: RoomHolder;
}) {
	const add = useAddRoomMutation(projectId, location.id);
	const usedNames = useRoomNames(projectId);
	const restored = useSessionDraft("add-room", (variables) => {
		if (typeof variables !== "object" || variables === null) return undefined;
		if (!("name" in variables) || typeof variables.name !== "string") {
			return undefined;
		}
		return variables.name;
	});
	const clearDraft = useClearSessionDraft("add-room");
	const [adding, setAdding] = useState(restored !== undefined);
	const addButton = useFocusOnClose<HTMLButtonElement>(adding);
	const [name, setName] = useState(restored ?? "");
	const [error, setError] = useState<string>();
	const attempt = useRef<{ id: string; name: string }>(undefined);

	function close() {
		clearDraft();
		setAdding(false);
		setName("");
		setError(undefined);
		attempt.current = undefined;
		add.reset();
	}

	function submit(chosen: string) {
		if (attempt.current?.name !== chosen) {
			attempt.current = { id: uuidV7(), name: chosen };
		}

		add.mutate(
			{ id: attempt.current.id, name: chosen },
			{
				onSuccess: () => {
					clearDraft();
					setName("");
					setError(undefined);
					attempt.current = undefined;
					add.reset();
				},
				onError: (failure) => {
					if (isRoomNameTaken(failure)) {
						setError(roomNameTakenText(holder));
						attempt.current = undefined;
					}
				},
			},
		);
	}

	if (!adding) {
		return (
			<li className="border-t border-border py-(--space-1) pl-(--space-2) first:border-t-0">
				<Button
					ref={addButton}
					type="button"
					variant="ghost"
					className="text-primary"
					onClick={() => setAdding(true)}
				>
					<Plus aria-hidden="true" />
					Adicionar cômodo
				</Button>
			</li>
		);
	}

	const failed = add.isError && !isRoomNameTaken(add.error);

	return (
		<li className="border-t border-border first:border-t-0">
			<form
				noValidate
				className="grid gap-(--space-3) px-(--space-4) pt-(--space-3) pb-(--space-4)"
				onSubmit={(event) => event.preventDefault()}
				onKeyDown={(event) => closeOnEscape(event, close, add.isPending)}
			>
				<RoomSuggestField
					label="Adicionar cômodo"
					autoFocus
					value={name}
					onValueChange={(next) => {
						setError(undefined);
						setName(next);
					}}
					onAdd={submit}
					used={usedNames}
					present={location.rooms.map((room) => room.name)}
					presentLabel="Já está aqui"
					duplicateMessage={roomNameTakenText(holder)}
					maxItems={MAX_ROOMS_PER_LOCATION}
					maxMessage={roomLimitText(holder)}
					pending={add.isPending}
					error={
						error ??
						(failed
							? "Não foi possível adicionar o cômodo.\nConfira sua conexão e tente de novo."
							: undefined)
					}
				/>
				<div className="flex gap-(--space-2) max-md:*:flex-1">
					<Button
						type="button"
						variant="outline"
						disabled={add.isPending}
						onClick={close}
					>
						Fechar
					</Button>
				</div>
			</form>
		</li>
	);
}
