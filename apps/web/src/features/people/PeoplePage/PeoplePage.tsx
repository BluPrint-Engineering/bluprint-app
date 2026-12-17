import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { BackLink, PageMain } from "@/components/PageBand";
import { organizationInvitationsQueryOptions } from "@/features/invitations";
import { firstLoadState } from "@/lib/firstLoadState";
import { organizationQueryOptions } from "../../account/api";
import { failureOf, peopleQueryOptions } from "../api";
import { PeopleBand } from "../components/PeopleBand";
import { useLeavePeople } from "../useLeavePeople";
import { PeopleSkeleton } from "./PeopleSkeleton";
import { PeopleView } from "./PeopleView";

export function PeoplePage({ viewerId }: { viewerId: string }) {
	const organization = useQuery(organizationQueryOptions);
	const people = useQuery(peopleQueryOptions);
	const invitations = useQuery({
		...organizationInvitationsQueryOptions,
		retry: (failures, error) => failureOf(error) === "failed" && failures < 3,
	});
	const leave = useLeavePeople();
	const forbidden = [people.error, invitations.error].some(
		(error) => failureOf(error) === "forbidden",
	);
	useEffect(() => {
		if (forbidden) void leave();
	}, [forbidden, leave]);

	const name =
		organization.data?.name ??
		(firstLoadState(organization) === "loading" ? undefined : null);
	if (!forbidden && people.data && invitations.data) {
		return (
			<PeopleView
				name={name}
				people={people.data.people}
				invitations={invitations.data.invitations}
				viewerId={viewerId}
			/>
		);
	}

	const missing = !people.data ? people : invitations;
	const state = firstLoadState(missing);
	return (
		<>
			<PeopleBand
				back={
					<BackLink to="/projects" activeOptions={{ exact: true }}>
						Obras
					</BackLink>
				}
				title="Pessoas"
				meta={name}
			/>
			<PageMain>
				{!forbidden &&
					(state === "loading" ? (
						<PeopleSkeleton />
					) : (
						<LoadFailure
							state={state}
							title={
								!people.data
									? "Não foi possível carregar as pessoas"
									: "Não foi possível carregar os convites"
							}
							onRetry={() => missing.refetch()}
						/>
					))}
			</PageMain>
		</>
	);
}
