import type { TeamAdditionProject } from "@bluprint/shared";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import {
	type AddPeopleOutcome,
	type ChosenInvitation,
	InvitationsFailed,
	type MarkedProject,
	type TeamAdditionDraft,
	teamAdditionProjectsQueryOptions,
	teamAdditionRefusalOf,
	teamQueryOptions,
	useAddPeopleMutation,
} from "../api";
import type { AddPeopleSource } from "./AddPeopleDialog";
import { sentText } from "./addPeopleText";
import { batchOf, rowKey } from "./chosenRows";
import type { ProjectsReading } from "./ProjectChecks";
import { useChosenRows } from "./useChosenRows";

function useProjectsReading(currentId: string | undefined): ProjectsReading {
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

function announce(
	{ added, invitations }: AddPeopleOutcome,
	sent: readonly ChosenInvitation[],
) {
	const delivered = invitations.filter(
		(each) => each.outcome !== "already_member",
	);
	const notSent = delivered.filter((each) => !each.sent).length;
	const text = sentText({ added, sent: delivered.length - notSent, notSent });
	if (notSent > 0) toast.error(text);
	else if (text) toast.success(text);
	return sent.filter(
		(_, index) => invitations[index]?.outcome === "already_member",
	);
}

export function useAddPeopleForm({
	source,
	fixedRole,
	restored,
	onClose,
}: {
	source: AddPeopleSource;
	fixedRole: boolean;
	restored: TeamAdditionDraft | undefined;
	onClose: () => void;
}) {
	const project = source.kind === "team" ? source.project : undefined;
	const initialPerson = source.kind === "person" ? source.person : undefined;
	const chosen = useChosenRows(restored, fixedRole, initialPerson);
	const [chosenProjects, setChosenProjects] = useState<MarkedProject[]>(
		restored?.projects ??
			(project ? [{ id: project.id, name: project.name }] : []),
	);
	const [missingProject, setMissingProject] = useState(false);
	const reading = useProjectsReading(project?.id);
	const marked = markedOn(reading, chosenProjects);
	const onEveryProject = useOnEveryProject(marked);
	const add = useAddPeopleMutation();
	const clearDraft = useClearSessionDraft("add-people");
	const needsProject =
		fixedRole || chosen.rows.some((row) => row.kind === "member");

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
		if (chosen.rows.length === 0 || add.isPending) return;
		if (needsProject && marked.length === 0) return setMissingProject(true);
		const batch = batchOf(chosen.rows);
		add.mutate(
			{ ...batch, entry: source.kind, projects: marked },
			{
				onSuccess: (outcome) => {
					const kept = announce(outcome, batch.invitations);
					if (kept.length === 0) close();
					else chosen.keepAlreadyMembers(kept);
				},
				onError: (error) => {
					if (!(error instanceof InvitationsFailed)) return;
					chosen.keepInvitations();
					if (error.added > 0) toast.success(sentText({ added: error.added }));
				},
			},
		);
	}

	return {
		rows: chosen.rows,
		alreadyMember: chosen.alreadyMember,
		chosenKeys: new Set(chosen.rows.map(rowKey)),
		reading,
		marked: new Set(marked.map(({ id }) => id)),
		missingProject: missingProject && needsProject,
		onEveryProject,
		pending: add.isPending,
		failed: add.isError,
		refusal: teamAdditionRefusalOf(add.error),
		pickPerson: chosen.pickPerson,
		pickInvite: chosen.pickInvite,
		setRole: chosen.setRole,
		remove: chosen.remove,
		toggleProject,
		close,
		submit,
	};
}
