import {
	type DefaultRole,
	type EffectiveRole,
	MAX_TEAM_ADDITION_PEOPLE,
} from "@bluprint/shared";
import { useState } from "react";
import type { ChosenInvitation, ChosenPerson, TeamAdditionDraft } from "../api";
import { type ChosenRow, rowKey, rowsOf, withRole } from "./chosenRows";

export function useChosenRows(
	restored: TeamAdditionDraft | undefined,
	fixedRole: boolean,
	initialPerson: ChosenPerson | undefined,
) {
	const [rows, setRows] = useState<ChosenRow[]>(() =>
		restored === undefined && initialPerson
			? [{ kind: "member", ...initialPerson }]
			: rowsOf(restored, fixedRole),
	);
	const [alreadyMember, setAlreadyMember] = useState<ReadonlySet<string>>(
		new Set(),
	);

	function pick(row: ChosenRow) {
		if (rows.length >= MAX_TEAM_ADDITION_PEOPLE) return false;
		setRows([...rows, fixedRole ? withRole(row, "assistant") : row]);
		return true;
	}

	return {
		rows,
		alreadyMember,
		pickPerson: ({
			userId,
			name,
			role,
			image,
		}: {
			userId: string;
			name: string;
			role: EffectiveRole;
			image?: string | null;
		}) => pick({ kind: "member", userId, name, role, image }),
		pickInvite: (email: string) =>
			pick({ kind: "invite", email, role: "assistant" }),
		setRole: (key: string, role: DefaultRole) =>
			setRows(
				rows.map((row) => (rowKey(row) === key ? withRole(row, role) : row)),
			),
		remove: (key: string) => setRows(rows.filter((row) => rowKey(row) !== key)),
		keepInvitations: () =>
			setRows((current) => current.filter((row) => row.kind === "invite")),
		keepAlreadyMembers: (invitations: readonly ChosenInvitation[]) => {
			setRows(invitations.map((each) => ({ kind: "invite", ...each })));
			setAlreadyMember(new Set(invitations.map(({ email }) => email)));
		},
	};
}
