import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { useEffect } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { BackLink, PageMain } from "@/components/PageBand";
import { StateBlock } from "@/components/StateBlock";
import { firstLoadState } from "@/lib/firstLoadState";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { organizationQueryOptions } from "../../account/api";
import { failureOf, peopleQueryOptions } from "../api";
import { PeopleBand } from "../components/PeopleBand";
import { useLeavePeople } from "../useLeavePeople";
import { PeopleList } from "./PeopleList";
import { PeopleSkeleton } from "./PeopleSkeleton";

function PeopleBody({ viewerId }: { viewerId: string }) {
	const desktop = useIsDesktop();
	const people = useQuery(peopleQueryOptions);

	if (!people.data) {
		const state = firstLoadState(people);
		if (state === "loading") return <PeopleSkeleton />;
		return (
			<LoadFailure
				state={state}
				title="Não foi possível carregar as pessoas"
				onRetry={() => people.refetch()}
			/>
		);
	}
	if (people.data.people.every(({ userId }) => userId === viewerId)) {
		return (
			<StateBlock
				icon={Users}
				title="Só você por aqui"
				description="Adicione quem trabalha nas obras."
			/>
		);
	}
	return (
		<PeopleList
			people={people.data.people}
			viewerId={viewerId}
			desktop={desktop}
		/>
	);
}

export function PeoplePage({ viewerId }: { viewerId: string }) {
	const organization = useQuery(organizationQueryOptions);
	const people = useQuery(peopleQueryOptions);
	const leave = useLeavePeople();
	const forbidden = people.isError && failureOf(people.error) === "forbidden";

	useEffect(() => {
		if (forbidden) void leave();
	}, [forbidden, leave]);

	return (
		<>
			<PeopleBand
				back={
					<BackLink to="/projects" activeOptions={{ exact: true }}>
						Obras
					</BackLink>
				}
				title="Pessoas"
				meta={
					organization.data?.name ??
					(firstLoadState(organization) === "loading" ? undefined : null)
				}
			/>
			<PageMain>{!forbidden && <PeopleBody viewerId={viewerId} />}</PageMain>
		</>
	);
}
