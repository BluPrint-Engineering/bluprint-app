import type { EffectiveRole, Person, PersonProject } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { firstName } from "@/utils/firstName";
import {
	peopleQueryOptions,
	personQueryOptions,
	removeFromTeam,
	setTeamRole,
} from "../../api";
import { ROLE_LABELS } from "../../peopleText";
import { usePersonFailure } from "../usePersonFailure";

interface RoleChange {
	project: PersonProject;
	role: EffectiveRole;
	undoAt?: number;
}

function withRole(
	projects: PersonProject[],
	{ project, role, undoAt }: RoleChange,
): PersonProject[] {
	if (projects.some(({ projectId }) => projectId === project.projectId)) {
		return projects.map((each) =>
			each.projectId === project.projectId ? { ...each, role } : each,
		);
	}
	const at = Math.min(undoAt ?? projects.length, projects.length);
	return [
		...projects.slice(0, at),
		{ ...project, role },
		...projects.slice(at),
	];
}

export function useTeamActions(person: Person) {
	const queryClient = useQueryClient();
	const fail = usePersonFailure(person.userId);
	const { queryKey } = personQueryOptions(person.userId);

	async function changeProjects(
		change: (projects: PersonProject[]) => PersonProject[],
	) {
		await queryClient.cancelQueries({ queryKey });
		const previous = queryClient.getQueryData<Person>(queryKey);
		queryClient.setQueryData<Person>(queryKey, (old) =>
			old ? { ...old, projects: change(old.projects) } : old,
		);
		return { previous };
	}
	const restore = (context: { previous?: Person | undefined } | undefined) => {
		if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
	};
	const settle = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey }),
			queryClient.invalidateQueries({
				queryKey: peopleQueryOptions.queryKey,
				exact: true,
			}),
		]);

	const setRole = useMutation({
		mutationFn: ({ project, role }: RoleChange) =>
			setTeamRole(project.projectId, person.userId, role),
		onMutate: (change) =>
			changeProjects((projects) => withRole(projects, change)),
		onError: (error, _change, context) => {
			restore(context);
			fail(error);
		},
		onSuccess: (_member, { project, role, undoAt }) => {
			if (undoAt !== undefined) return;
			toast.success(
				`${firstName(person.name)} agora é ${ROLE_LABELS[role]} em ${project.name}`,
			);
		},
		onSettled: settle,
	});

	const remove = useMutation({
		mutationFn: (project: PersonProject) =>
			removeFromTeam(project.projectId, person.userId),
		onMutate: (project) =>
			changeProjects((projects) =>
				projects.filter(({ projectId }) => projectId !== project.projectId),
			),
		onError: (error, _project, context) => {
			restore(context);
			fail(error);
		},
		onSuccess: (_none, project, context) => {
			const undoAt =
				context.previous?.projects.findIndex(
					({ projectId }) => projectId === project.projectId,
				) ?? 0;
			toast(`${person.name} saiu de ${project.name}`, {
				action: {
					label: (
						<>
							<Undo2 className="size-4" aria-hidden="true" />
							Desfazer
						</>
					),
					onClick: () =>
						setRole.mutate({ project, role: project.role, undoAt }),
				},
			});
		},
		onSettled: settle,
	});

	return {
		setRole: (project: PersonProject, role: EffectiveRole) => {
			if (role !== project.role) setRole.mutate({ project, role });
		},
		remove: (project: PersonProject) => remove.mutate(project),
	};
}
