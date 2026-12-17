import {
	type EffectiveRole,
	MAX_TEAM_ADDITION_PEOPLE,
	type ProjectSummary,
	type TeamAdditionProject,
} from "@bluprint/shared";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import {
	type ChosenPerson,
	type MarkedProject,
	type TeamAdditionDraft,
	teamAdditionProjectsQueryOptions,
	teamAdditionRefusalOf,
	teamQueryOptions,
	useAddPeopleMutation,
} from "../api";
import { addedText } from "./addPeopleText";
import type { ProjectsReading } from "./ProjectChecks";

function useProjectsReading(currentId: string): ProjectsReading {
	const projects = useQuery(teamAdditionProjectsQueryOptions);
	if (projects.data) {
		const list = projects.data.projects;
		return {
			kind: "ready",
			projects: [
				...list.filter(({ id }) => id === currentId),
				...list.filter(({ id }) => id !== currentId),
			],
		};
	}
	return firstLoadState(projects) === "failed"
		? { kind: "failed", retry: () => void projects.refetch() }
		: { kind: "loading" };
}

function useOnEveryProject(marked: readonly MarkedProject[]) {
	const teams = useQueries({
		queries: marked.map(({ id }) => teamQueryOptions(id)),
	});
	if (marked.length === 0 || teams.some((team) => !team.data)) {
		return new Set<string>();
	}
	const [first, ...rest] = teams.map(
		(team) => new Set(team.data?.members.map(({ userId }) => userId)),
	);
	return new Set(
		[...(first ?? [])].filter((userId) =>
			rest.every((team) => team.has(userId)),
		),
	);
}

function markedOn(
	reading: ProjectsReading,
	marked: readonly MarkedProject[],
): MarkedProject[] {
	if (reading.kind !== "ready") return [...marked];
	return reading.projects.filter(({ id }) =>
		marked.some((project) => project.id === id),
	);
}

export function useAddPeopleForm({
	project,
	fixedRole,
	restored,
	onClose,
}: {
	project: ProjectSummary;
	fixedRole: boolean;
	restored: TeamAdditionDraft | undefined;
	onClose: () => void;
}) {
	const [people, setPeople] = useState<ChosenPerson[]>(() =>
		(restored?.people ?? []).map((person) =>
			fixedRole ? { ...person, role: "assistant" } : person,
		),
	);
	const [chosenProjects, setChosenProjects] = useState<MarkedProject[]>(
		restored?.projects ?? [{ id: project.id, name: project.name }],
	);
	const [missingProject, setMissingProject] = useState(false);
	const reading = useProjectsReading(project.id);
	const marked = markedOn(reading, chosenProjects);
	const onEveryProject = useOnEveryProject(marked);
	const add = useAddPeopleMutation();
	const clearDraft = useClearSessionDraft("add-people");
	const refusal = teamAdditionRefusalOf(add.error);

	function pickPerson(person: {
		userId: string;
		name: string;
		role: EffectiveRole;
	}) {
		if (people.length >= MAX_TEAM_ADDITION_PEOPLE) return false;
		const role = fixedRole ? "assistant" : person.role;
		setPeople([...people, { userId: person.userId, name: person.name, role }]);
		return true;
	}

	function toggleProject(next: TeamAdditionProject, checked: boolean) {
		setMissingProject(false);
		const others = marked.filter(({ id }) => id !== next.id);
		setChosenProjects(checked ? [...others, next] : others);
	}

	function close() {
		clearDraft();
		onClose();
	}

	function submit() {
		if (people.length === 0 || add.isPending) return;
		if (marked.length === 0) return setMissingProject(true);
		add.mutate(
			{ people, projects: marked },
			{
				onSuccess: () => {
					toast.success(addedText(people.length));
					close();
				},
			},
		);
	}

	return {
		people,
		reading,
		marked: new Set(marked.map(({ id }) => id)),
		missingProject,
		onEveryProject,
		pending: add.isPending,
		failed: add.isError,
		refusal,
		pickPerson,
		setRole: (userId: string, role: EffectiveRole) =>
			setPeople(people.map((p) => (p.userId === userId ? { ...p, role } : p))),
		removePerson: (userId: string) =>
			setPeople(people.filter((p) => p.userId !== userId)),
		toggleProject,
		close,
		submit,
	};
}
