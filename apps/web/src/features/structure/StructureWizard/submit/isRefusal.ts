import {
	DISCIPLINE_LIMIT_REACHED,
	DISCIPLINE_NAME_TAKEN,
	LOCATION_NAME_TAKEN,
	NO_UNITS_LEFT,
	PROJECT_DELIVERED,
	ROOM_NAME_TAKEN,
	TYPOLOGY_NAME_TAKEN,
} from "@bluprint/shared";
import { ApiError } from "@/lib/api";

export function isRefusal(error: unknown): boolean {
	if (!(error instanceof ApiError)) return false;
	if ([400, 401, 403, 404].includes(error.status)) return true;
	return (
		error.problem?.code !== undefined &&
		[
			NO_UNITS_LEFT,
			LOCATION_NAME_TAKEN,
			TYPOLOGY_NAME_TAKEN,
			ROOM_NAME_TAKEN,
			DISCIPLINE_NAME_TAKEN,
			DISCIPLINE_LIMIT_REACHED,
			PROJECT_DELIVERED,
		].includes(error.problem.code)
	);
}
