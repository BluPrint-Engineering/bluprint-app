import {
	type EffectiveRole,
	PERSON_NOT_FOUND,
	type Person,
	PROJECT_DELIVERED,
	personListSchema,
	personSchema,
	teamMemberSchema,
} from "@bluprint/shared";
import { queryOptions } from "@tanstack/react-query";
import { ApiError, apiFetch, apiSend } from "@/lib/api";

const JSON_HEADERS = { "content-type": "application/json" };

export type PeopleFailure =
	| "gone"
	| "delivered"
	| "changed"
	| "forbidden"
	| "failed";

export function failureOf(error: unknown): PeopleFailure {
	if (!(error instanceof ApiError)) return "failed";
	if (error.status === 403) return "forbidden";
	const code = error.problem?.code;
	if (code === PERSON_NOT_FOUND) return "gone";
	if (code === PROJECT_DELIVERED) return "delivered";
	if (error.status === 404 || error.status === 409) return "changed";
	return "failed";
}

function retryUnlessRefused(failures: number, error: unknown) {
	return failureOf(error) === "failed" && failures < 3;
}

const personPath = (userId: string) =>
	`/organization/people/${encodeURIComponent(userId)}`;

const teamPath = (projectId: string, userId: string) =>
	`/projects/${projectId}/team/${encodeURIComponent(userId)}`;

export const peopleQueryOptions = queryOptions({
	queryKey: ["organization", "people"],
	queryFn: () => apiFetch("/organization/people", personListSchema),
	retry: retryUnlessRefused,
});

export function personQueryOptions(userId: string) {
	return queryOptions({
		queryKey: ["organization", "people", "detail", userId],
		queryFn: () => apiFetch(personPath(userId), personSchema),
		retry: retryUnlessRefused,
	});
}

export function updatePerson(
	userId: string,
	role: Person["role"],
): Promise<Person> {
	return apiFetch(personPath(userId), personSchema, {
		method: "PATCH",
		headers: JSON_HEADERS,
		body: JSON.stringify({ role }),
	});
}

export function removePerson(userId: string): Promise<void> {
	return apiSend(personPath(userId), { method: "DELETE" });
}

export function setTeamRole(
	projectId: string,
	userId: string,
	role: EffectiveRole,
) {
	return apiFetch(teamPath(projectId, userId), teamMemberSchema, {
		method: "PUT",
		headers: JSON_HEADERS,
		body: JSON.stringify({ role }),
	});
}

export function removeFromTeam(
	projectId: string,
	userId: string,
): Promise<void> {
	return apiSend(teamPath(projectId, userId), { method: "DELETE" });
}
