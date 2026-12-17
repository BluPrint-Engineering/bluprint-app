import type {
	EffectiveRole,
	ProjectSummary,
	TeamMember,
} from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import {
	isProjectDelivered,
	isProjectNotFound,
	projectQueryOptions,
} from "@/features/projects/api";
import {
	isTeamChanged,
	isTeamForbidden,
	useRemoveFromTeamMutation,
	useSetTeamRoleMutation,
} from "../api";
import type { TeamPerson } from "./teamPeople";
import {
	CHANGED_TEXT,
	DELIVERED_TEXT,
	FORBIDDEN_TEXT,
	removedText,
	roleChangedText,
	SAVE_FAILED,
	UNDO,
} from "./teamText";

export interface RowActions {
	member: TeamMember;
	changesRole: boolean;
	onRole: (role: EffectiveRole) => void;
	onRemove: () => void;
}

function failureText(error: unknown): string {
	if (isProjectDelivered(error)) return DELIVERED_TEXT;
	if (isTeamForbidden(error)) return FORBIDDEN_TEXT;
	if (isTeamChanged(error)) return CHANGED_TEXT;
	return SAVE_FAILED;
}

export function useTeamActions(project: ProjectSummary) {
	const queryClient = useQueryClient();
	const setRole = useSetTeamRoleMutation(project.id);
	const remove = useRemoveFromTeamMutation(project.id);

	function warn(error: unknown) {
		if (
			isProjectNotFound(error) ||
			isProjectDelivered(error) ||
			isTeamForbidden(error)
		) {
			void queryClient.invalidateQueries({
				queryKey: projectQueryOptions(project.id).queryKey,
			});
		}
		if (!isProjectNotFound(error)) toast.error(failureText(error));
	}

	async function changeRole(member: TeamMember, role: EffectiveRole) {
		if (member.role === role) return;
		try {
			await setRole.mutateAsync({ ...member, role });
			toast.success(roleChangedText(member.name, role));
		} catch (error) {
			warn(error);
		}
	}

	async function undoRemoval(member: TeamMember) {
		try {
			await setRole.mutateAsync(member);
		} catch (error) {
			warn(error);
		}
	}

	async function removeFromTeam(member: TeamMember) {
		try {
			await remove.mutateAsync(member);
			toast.success(removedText(member.name), {
				action: {
					label: (
						<>
							<Undo2 className="size-4" aria-hidden="true" />
							{UNDO}
						</>
					),
					onClick: () => void undoRemoval(member),
				},
			});
		} catch (error) {
			warn(error);
		}
	}

	return function actionsOf(person: TeamPerson): RowActions | undefined {
		if (project.status !== "active" || person.role === "admin") return;
		const admin = project.role === "admin";
		if (!admin && !(project.role === "manager" && person.role === "assistant"))
			return;
		return {
			member: person,
			changesRole: admin,
			onRole: (role) => void changeRole(person, role),
			onRemove: () => void removeFromTeam(person),
		};
	};
}
