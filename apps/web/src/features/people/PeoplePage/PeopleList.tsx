import type { Invitation, PersonListItem } from "@bluprint/shared";
import { useId, useState } from "react";
import { matchesSearch } from "@/utils/matchesSearch";
import { peopleCountText } from "@/utils/peopleCountText";
import { LIST_CARD } from "../components/listCard";
import { SectionHeading } from "../components/SectionHeading";
import { PeopleInvitations } from "./PeopleInvitations";
import { PeopleSearch } from "./PeopleSearch";
import { PersonRow } from "./PersonRow";

const HELP =
	"Toque numa pessoa para ver as obras dela, trocar o papel padrão ou tirar da construtora.";

export function PeopleList({
	people,
	invitations,
	viewerId,
	desktop,
}: {
	people: readonly PersonListItem[];
	invitations: readonly Invitation[];
	viewerId: string;
	desktop: boolean;
}) {
	const headingId = useId();
	const [search, setSearch] = useState("");
	const shown = people.filter(
		({ name, email }) =>
			matchesSearch(name, search) || matchesSearch(email, search),
	);

	return (
		<div className="grid gap-(--space-5) md:gap-(--space-6)">
			<PeopleSearch value={search} onChange={setSearch} desktop={desktop} />
			<PeopleInvitations
				invitations={invitations.filter(({ email }) =>
					matchesSearch(email, search),
				)}
			/>
			<section aria-labelledby={headingId} className="grid gap-(--space-3)">
				<SectionHeading
					id={headingId}
					title="Na construtora"
					count={{ value: shown.length, label: peopleCountText(shown.length) }}
					help={HELP}
				/>
				{shown.length > 0 ? (
					<ul className={LIST_CARD}>
						{shown.map((person) => (
							<PersonRow
								key={person.userId}
								person={person}
								viewer={person.userId === viewerId}
								desktop={desktop}
							/>
						))}
					</ul>
				) : (
					<p className="text-sm text-muted-foreground">
						Ninguém com esse nome.
					</p>
				)}
			</section>
		</div>
	);
}
