import type { DroppedRoom, Room } from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { isRoomGone, isRoomNameTaken } from "../../api/errors";
import { locationQueryOptions } from "../../api/reads";
import {
	useGiveRoomBackMutation,
	useRemoveRoomMutation,
} from "../../api/rooms";
import { holderText } from "../holderText";
import { type RoomHolder, roomNameTakenText } from "../roomNames";

export function useRoomRemoval(
	projectId: string,
	locationId: string,
	holder: RoomHolder,
) {
	const text = holderText(holder);
	const queryClient = useQueryClient();
	const remove = useRemoveRoomMutation(projectId, locationId);
	const giveBack = useGiveRoomBackMutation(projectId, locationId);

	function removeRoom(room: Room) {
		remove.mutate(room.id, {
			onError: (failure) =>
				isRoomGone(failure)
					? toast(text.roomGone(room.name))
					: toast.error(
							`Não foi possível remover o cômodo ${room.name}.\nConfira sua conexão e tente de novo.`,
						),
		});
	}

	function isBack(dropped: DroppedRoom) {
		const reread = queryClient.getQueryData(
			locationQueryOptions(projectId, locationId).queryKey,
		);
		return reread?.rooms.some(
			(room) => room.typologyRoomId === dropped.typologyRoomId,
		);
	}

	function giveRoomBack(dropped: DroppedRoom) {
		giveBack.mutate(dropped.typologyRoomId, {
			onError: (failure) => {
				if (isRoomGone(failure)) {
					toast(
						isBack(dropped)
							? text.roomBack(dropped.name)
							: text.roomGone(dropped.name),
					);
				} else {
					toast.error(
						isRoomNameTaken(failure)
							? `Não foi possível devolver o cômodo ${dropped.name}.\n${roomNameTakenText(holder)}`
							: `Não foi possível devolver o cômodo ${dropped.name}.\nConfira sua conexão e tente de novo.`,
					);
				}
			},
		});
	}

	return { removeRoom, giveRoomBack, givingBack: giveBack.isPending };
}
