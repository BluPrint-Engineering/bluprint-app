import type { Room } from "@bluprint/shared";
import { useEffect, useRef, useState } from "react";
import { useSessionDraft } from "@/features/auth";

export function useRenamingRoom(rooms: Room[]) {
	const restoredRename = useSessionDraft("rename-room", (variables) => {
		if (typeof variables !== "object" || variables === null) return undefined;
		if (!("roomId" in variables) || typeof variables.roomId !== "string") {
			return undefined;
		}
		return variables.roomId;
	});
	const [renaming, setRenaming] = useState<Room>();
	const openedRename = useRef(false);
	useEffect(() => {
		if (openedRename.current || !restoredRename) return;
		const room = rooms.find((item) => item.id === restoredRename);
		if (!room) return;
		openedRename.current = true;
		setRenaming(room);
	}, [rooms, restoredRename]);
	return [renaming, setRenaming] as const;
}
