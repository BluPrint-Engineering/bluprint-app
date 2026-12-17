import type { Invitation, PersonListItem } from "@bluprint/shared";
import { Users } from "lucide-react";
import { BackLink, PageMain } from "@/components/PageBand";
import { StateBlock } from "@/components/StateBlock";
import {
	AddPeopleBar,
	AddPeopleButton,
	AddPeopleDialog,
	useAddPeople,
} from "@/features/team";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { PeopleBand } from "../components/PeopleBand";
import { useRefreshPeople } from "../useRefreshPeople";
import { PeopleList } from "./PeopleList";

function PeopleAddDialog({
	control,
	entry,
	viewerId,
}: {
	control: ReturnType<typeof useAddPeople>;
	entry: "people-list" | "people-empty";
	viewerId: string;
}) {
	const refresh = useRefreshPeople();
	if (!control.open) return null;
	return (
		<AddPeopleDialog
			source={{ kind: entry }}
			viewerId={viewerId}
			restored={control.restored}
			onClose={() => {
				control.hide();
				refresh();
			}}
			returnFocus={() => control.opener.current}
		/>
	);
}

export function PeopleView({
	people,
	invitations,
	viewerId,
	name,
}: {
	people: readonly PersonListItem[];
	invitations: readonly Invitation[];
	viewerId: string;
	name: string | null | undefined;
}) {
	const desktop = useIsDesktop();
	const list = useAddPeople("people-list");
	const empty = useAddPeople("people-empty");
	const alone =
		people.length === 1 &&
		people[0]?.userId === viewerId &&
		invitations.length === 0;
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
				action={
					!alone &&
					desktop && (
						<AddPeopleButton
							ref={list.opener}
							size="default"
							onClick={list.show}
						/>
					)
				}
			/>
			<PageMain>
				{alone ? (
					<StateBlock
						icon={Users}
						title="Só você por aqui"
						description="Adicione quem trabalha nas obras."
					>
						<AddPeopleButton
							ref={empty.opener}
							size="lg"
							onClick={empty.show}
						/>
					</StateBlock>
				) : (
					<div className="max-md:pb-(--bottom-bar-height)">
						<PeopleList
							people={people}
							invitations={invitations}
							viewerId={viewerId}
							desktop={desktop}
						/>
						{!desktop && (
							<AddPeopleBar opener={list.opener} onClick={list.show} />
						)}
					</div>
				)}
				<PeopleAddDialog
					control={list}
					entry="people-list"
					viewerId={viewerId}
				/>
				<PeopleAddDialog
					control={empty}
					entry="people-empty"
					viewerId={viewerId}
				/>
			</PageMain>
		</>
	);
}
