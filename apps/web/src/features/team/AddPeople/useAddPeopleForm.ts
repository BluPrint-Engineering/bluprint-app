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

interface AddSummary {
	text: string;
	failed: boolean;
}

function summaryOf({ added, invitations }: AddPeopleOutcome): AddSummary {
	const delivered = invitations.filter(
		(each) => each.outcome !== "already_member",
	);
	const notSent = delivered.filter((each) => !each.sent).length;
	return {
		text: sentText({ added, sent: delivered.length - notSent, notSent }),
		failed: notSent > 0,
	};
}

function announce({ text, failed }: AddSummary) {
	if (failed) toast.error(text);
	else if (text) toast.success(text);
}

function alreadyMembers(
	sent: readonly ChosenInvitation[],
	{ invitations }: AddPeopleOutcome,
) {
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
	const [summary, setSummary] = useState<AddSummary>();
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
		setSummary(undefined);
		add.mutate(
			{ ...batch, entry: source.kind, projects: marked },
			{
				onSuccess: (outcome) => {
					const kept = alreadyMembers(batch.invitations, outcome);
					if (kept.length === 0) {
						announce(summaryOf(outcome));
						return close();
					}
					setSummary(summaryOf(outcome));
					chosen.keepAlreadyMembers(kept);
				},
				onError: (error) => {
					if (!(error instanceof InvitationsFailed)) return;
					chosen.keepInvitations();
					const text = sentText({ added: error.added });
					setSummary({ text, failed: false });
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
		summary: summary?.text ? summary : undefined,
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
