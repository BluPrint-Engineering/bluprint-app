import {
	type DefaultRole,
	defaultRoleSchema,
	effectiveRoleSchema,
} from "@bluprint/shared";
import type { ChosenInvitation, ChosenPerson, TeamAdditionDraft } from "../api";

export type ChosenRow =
	| ({ kind: "member" } & ChosenPerson)
	| ({ kind: "invite" } & ChosenInvitation);

export const rowKey = (row: ChosenRow) =>
	row.kind === "member" ? row.userId : row.email;

export const rowName = (row: ChosenRow) =>
	row.kind === "member" ? row.name : row.email;

export const rolesOf = (row: ChosenRow): readonly DefaultRole[] =>
	row.kind === "member"
		? effectiveRoleSchema.options
		: defaultRoleSchema.options;

export function withRole(row: ChosenRow, role: DefaultRole): ChosenRow {
	if (row.kind === "invite") return { ...row, role };
	return role === "admin" ? row : { ...row, role };
}

export function rowsOf(
	draft: TeamAdditionDraft | undefined,
	fixedRole: boolean,
): ChosenRow[] {
	const rows: ChosenRow[] = [
		...(draft?.people ?? []).map((person) => ({
			kind: "member" as const,
			...person,
		})),
		...(draft?.invitations ?? []).map((invitation) => ({
			kind: "invite" as const,
			...invitation,
		})),
	];
	return fixedRole ? rows.map((row) => withRole(row, "assistant")) : rows;
}

export function batchOf(
	rows: readonly ChosenRow[],
): Pick<TeamAdditionDraft, "people" | "invitations"> {
	return {
		people: rows.flatMap((row) =>
			row.kind === "member"
				? [
						{
							userId: row.userId,
							name: row.name,
							role: row.role,
							image: row.image,
						},
					]
				: [],
		),
		invitations: rows.flatMap((row) =>
			row.kind === "invite" ? [{ email: row.email, role: row.role }] : [],
		),
	};
}
