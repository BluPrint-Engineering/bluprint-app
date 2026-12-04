export interface DraftRoom {
	id: string;
	name: string;
}

interface RestoredEdit {
	version: number;
	rooms: DraftRoom[];
}

export function restoredEdit(
	variables: unknown,
	typologyId: string,
): RestoredEdit | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("typologyId" in variables) || variables.typologyId !== typologyId) {
		return undefined;
	}
	if (!("version" in variables) || typeof variables.version !== "number") {
		return undefined;
	}
	if (!("rooms" in variables) || !Array.isArray(variables.rooms))
		return undefined;
	const rooms: DraftRoom[] = [];
	for (const room of variables.rooms) {
		if (typeof room !== "object" || room === null) return undefined;
		if (!("id" in room) || !("name" in room)) return undefined;
		if (typeof room.id !== "string" || typeof room.name !== "string") {
			return undefined;
		}
		rooms.push({ id: room.id, name: room.name });
	}
	return { version: variables.version, rooms };
}

export function sameRooms(a: DraftRoom[], b: DraftRoom[]) {
	return (
		a.length === b.length &&
		a.every(
			(room, index) => room.id === b[index]?.id && room.name === b[index]?.name,
		)
	);
}

export function roomsTakenText(names: string[]) {
	const single = names.length === 1;
	return `A tipologia não pode ter ${single ? "o cômodo" : "os cômodos"} ${names.join(", ")}: uma unidade já tem ${single ? "um cômodo com esse nome" : "cômodos com esses nomes"}. Renomeie ${single ? "o cômodo" : "os cômodos"} na unidade e tente de novo.`;
}
