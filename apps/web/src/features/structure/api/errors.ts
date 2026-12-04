import {
	DISCIPLINE_LIMIT_REACHED,
	DISCIPLINE_NAME_TAKEN,
	LOCATION_NAME_TAKEN,
	LOCATION_NOT_FOUND,
	PROJECT_NOT_FOUND,
	ROOM_NAME_TAKEN,
	ROOM_NOT_FOUND,
	TYPOLOGY_CHANGED,
	TYPOLOGY_IN_USE,
	TYPOLOGY_NAME_TAKEN,
	TYPOLOGY_NOT_FOUND,
} from "@bluprint/shared";
import { ApiError } from "@/lib/api";

export function isNotFound(error: unknown) {
	return (
		error instanceof ApiError &&
		(error.problem?.code === PROJECT_NOT_FOUND ||
			error.problem?.code === LOCATION_NOT_FOUND)
	);
}

export function namesTakenOf(error: unknown): string[] | undefined {
	return error instanceof ApiError &&
		error.problem?.code === LOCATION_NAME_TAKEN
		? (error.problem.names ?? [])
		: undefined;
}

export function typologyNamesTakenOf(error: unknown): string[] | undefined {
	return error instanceof ApiError &&
		error.problem?.code === TYPOLOGY_NAME_TAKEN
		? (error.problem.names ?? [])
		: undefined;
}

export function isTypologyChanged(error: unknown) {
	return error instanceof ApiError && error.problem?.code === TYPOLOGY_CHANGED;
}

export function isTypologyGone(error: unknown) {
	return (
		error instanceof ApiError && error.problem?.code === TYPOLOGY_NOT_FOUND
	);
}

export function isTypologyInUse(error: unknown) {
	return error instanceof ApiError && error.problem?.code === TYPOLOGY_IN_USE;
}

export function roomNamesTakenOf(error: unknown): string[] | undefined {
	return error instanceof ApiError && error.problem?.code === ROOM_NAME_TAKEN
		? (error.problem.names ?? [])
		: undefined;
}

export function isRoomNameTaken(error: unknown) {
	return error instanceof ApiError && error.problem?.code === ROOM_NAME_TAKEN;
}

export function isRoomGone(error: unknown) {
	return (
		error instanceof ApiError &&
		(error.problem?.code === ROOM_NOT_FOUND ||
			error.problem?.code === LOCATION_NOT_FOUND)
	);
}

export function disciplineNameTakenOf(error: unknown): string | undefined {
	return error instanceof ApiError &&
		error.problem?.code === DISCIPLINE_NAME_TAKEN
		? error.problem.name
		: undefined;
}

export function refusedDisciplineIdOf(error: unknown): string | undefined {
	return error instanceof ApiError &&
		error.problem?.code === DISCIPLINE_NAME_TAKEN
		? error.problem.disciplineId
		: undefined;
}

export function isDisciplineLimitReached(error: unknown) {
	return (
		error instanceof ApiError &&
		error.problem?.code === DISCIPLINE_LIMIT_REACHED
	);
}

export function isDisciplineRefusal(error: unknown) {
	return (
		disciplineNameTakenOf(error) !== undefined ||
		isDisciplineLimitReached(error)
	);
}

export function isLocationNotFound(error: unknown) {
	return (
		error instanceof ApiError && error.problem?.code === LOCATION_NOT_FOUND
	);
}
