import type { Person } from "@bluprint/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { BackLink, PageMain } from "@/components/PageBand";
import { SectionSkeleton } from "@/components/SectionLoad";
import { firstLoadState } from "@/lib/firstLoadState";
import { failureOf, personQueryOptions } from "../api";
import { PeopleBand } from "../components/PeopleBand";
import { useLeavePeople } from "../useLeavePeople";
import { AccessSection } from "./access/AccessSection";
import { DefaultRoleSection } from "./defaultRole/DefaultRoleSection";
import { useDefaultRole } from "./defaultRole/useDefaultRole";
import { PersonProjects } from "./projects/PersonProjects";
import { backToListGone } from "./usePersonFailure";

function PersonBody({ person }: { person: Person }) {
	const defaultRole = useDefaultRole(person.userId);
	return (
		<div className="grid max-w-160 gap-(--space-8)">
			{person.role !== "admin" && (
				<DefaultRoleSection
					role={person.role}
					onChange={(role) => defaultRole.mutate(role)}
				/>
			)}
			<PersonProjects person={person} />
			<AccessSection person={person} />
		</div>
	);
}

function useLeaveWhenRefused(personId: string, error: unknown) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const leave = useLeavePeople();
	const failure = error ? failureOf(error) : undefined;

	useEffect(() => {
		if (failure === "forbidden") void leave();
		if (failure === "gone")
			void backToListGone(queryClient, navigate, personId);
	}, [failure, leave, navigate, personId, queryClient]);

	return failure === "forbidden" || failure === "gone";
}

export function PersonPage({ personId }: { personId: string }) {
	const person = useQuery(personQueryOptions(personId));
	const refused = useLeaveWhenRefused(personId, person.error);
	const state = firstLoadState(person);
	const missing = state === "loading" ? undefined : null;

	return (
		<>
			<PeopleBand
				back={
					<BackLink to="/people" activeOptions={{ exact: true }}>
						Pessoas
					</BackLink>
				}
				title={person.data?.name ?? missing}
				meta={person.data?.email ?? missing}
			/>
			<PageMain>
				{person.data && <PersonBody person={person.data} />}
				{!person.data && !refused && state === "loading" && (
					<SectionSkeleton label="Carregando a pessoa" />
				)}
				{!person.data && !refused && state !== "loading" && (
					<LoadFailure
						state={state}
						title="Não foi possível carregar esta pessoa"
						onRetry={() => person.refetch()}
					/>
				)}
			</PageMain>
		</>
	);
}
