import type { DroppedRoom, LocationDetail, Room } from "@bluprint/shared";
import { useRef } from "react";
import { toast } from "sonner";
import { isRoomNameTaken } from "../api/errors";
import { useGiveRoomBackMutation, useRemoveRoomMutation } from "../api/rooms";
import { plural } from "../plural";
import { holderText } from "./holderText";
import { RenameRoomDialog } from "./RenameRoomDialog";
import { type RoomHolder, roomNameTakenText } from "./roomNames";
import { AddRoomRow } from "./rooms/AddRoomRow";
import { DroppedRooms } from "./rooms/DroppedRooms";
import { RoomList } from "./rooms/RoomList";
import { RoomMenu } from "./rooms/RoomMenu";
import { RoomRow } from "./rooms/RoomRow";
import { useRenamingRoom } from "./rooms/useRenamingRoom";

export function RoomsCard({
	projectId,
	location,
	editable,
}: {
	projectId: string;
	location: LocationDetail;
	editable: boolean;
}) {
	const { rooms, droppedRooms, typology } = location;
	const holder: RoomHolder = location.type === "unit" ? "unit" : "common_area";
	const text = holderText(holder);
	const [renaming, setRenaming] = useRenamingRoom(location.rooms);
	const roomTriggers = useRef(new Map<string, HTMLButtonElement>());
	const remove = useRemoveRoomMutation(projectId, location.id);
	const giveBack = useGiveRoomBackMutation(projectId, location.id);

	function removeRoom(room: Room) {
		remove.mutate(room.id, {
			onError: () =>
				toast.error(
					`Não foi possível remover o cômodo ${room.name}. Confira sua conexão e tente de novo.`,
				),
		});
	}

	function giveRoomBack(dropped: DroppedRoom) {
		giveBack.mutate(dropped.typologyRoomId, {
			onError: (failure) =>
				toast.error(
					isRoomNameTaken(failure)
						? `Não foi possível devolver o cômodo ${dropped.name}. ${roomNameTakenText(holder)}`
						: `Não foi possível devolver o cômodo ${dropped.name}. Confira sua conexão e tente de novo.`,
				),
		});
	}

	return (
		<section className="grid content-start gap-(--space-3)">
			<div className="flex items-baseline justify-between gap-(--space-3)">
				<h2 className="text-lg font-semibold tracking-tight">Cômodos</h2>
				<span className="text-sm text-muted-foreground">
					{plural(rooms.length, "cômodo", "cômodos")}
				</span>
			</div>
			{rooms.length === 0 && !editable ? (
				<p className="text-sm text-muted-foreground">
					Nenhum cômodo cadastrado.
				</p>
			) : (
				<RoomList label="Cômodos">
					{rooms.map((room) => (
						<RoomRow
							key={room.id}
							name={room.name}
							badge={
								typology && room.typologyRoomId === null
									? text.ownRoomBadge
									: undefined
							}
							action={
								editable && (
									<RoomMenu
										room={room}
										removeLabel={
											room.typologyRoomId === null
												? "Remover cômodo"
												: text.removeTypologyRoom
										}
										onRename={() => setRenaming(room)}
										triggerRef={(trigger) => {
											if (trigger) roomTriggers.current.set(room.id, trigger);
											else roomTriggers.current.delete(room.id);
										}}
										onRemove={() => removeRoom(room)}
									/>
								)
							}
						/>
					))}
					{editable && (
						<AddRoomRow
							projectId={projectId}
							location={location}
							holder={holder}
						/>
					)}
				</RoomList>
			)}
			{typology && droppedRooms.length > 0 && (
				<DroppedRooms
					label={text.droppedRooms}
					typologyName={typology.name}
					droppedRooms={droppedRooms}
					editable={editable}
					pending={giveBack.isPending}
					onGiveBack={giveRoomBack}
				/>
			)}
			{renaming && (
				<RenameRoomDialog
					key={renaming.id}
					projectId={projectId}
					locationId={location.id}
					holder={holder}
					room={renaming}
					rooms={rooms}
					onClose={() => setRenaming(undefined)}
					returnFocus={() => roomTriggers.current.get(renaming.id)}
				/>
			)}
		</section>
	);
}
