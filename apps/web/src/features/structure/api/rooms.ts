import type { AddRoom } from "@bluprint/shared";
import { locationDetailSchema } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { JSON_HEADERS, roomNamesQueryOptions } from "./reads";
import { useLocationMutation } from "./structure";

export { roomNamesQueryOptions } from "./reads";

const NO_ROOM_NAMES: string[] = [];

export function useRoomNames(projectId: string): string[] {
	return (
		useQuery(roomNamesQueryOptions(projectId)).data?.names ?? NO_ROOM_NAMES
	);
}

export function useAddRoomMutation(projectId: string, locationId: string) {
	return useLocationMutation(
		projectId,
		locationId,
		(body: AddRoom) =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}/rooms`,
				locationDetailSchema,
				{
					method: "POST",
					headers: JSON_HEADERS,
					body: JSON.stringify(body),
				},
			),
		"add-room",
	);
}

export function useRenameRoomMutation(projectId: string, locationId: string) {
	return useLocationMutation(
		projectId,
		locationId,
		({ roomId, name }: { roomId: string; name: string }) =>
			apiFetch(`/projects/${projectId}/rooms/${roomId}`, locationDetailSchema, {
				method: "PATCH",
				headers: JSON_HEADERS,
				body: JSON.stringify({ name }),
			}),
		"rename-room",
	);
}

export function useRemoveRoomMutation(projectId: string, locationId: string) {
	return useLocationMutation(projectId, locationId, (roomId: string) =>
		apiFetch(`/projects/${projectId}/rooms/${roomId}`, locationDetailSchema, {
			method: "DELETE",
		}),
	);
}

export function useGiveRoomBackMutation(projectId: string, unitId: string) {
	return useLocationMutation(projectId, unitId, (typologyRoomId: string) =>
		apiFetch(
			`/projects/${projectId}/locations/${unitId}/dropped-rooms/${typologyRoomId}`,
			locationDetailSchema,
			{ method: "DELETE" },
		),
	);
}
