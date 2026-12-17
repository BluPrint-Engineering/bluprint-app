import { useId } from "react";
import { HelpTip } from "@/components/HelpTip";
import { peopleCountText } from "@/utils/peopleCountText";
import { TeamRow } from "./TeamRow";
import type { TeamPerson } from "./teamPeople";
import { ON_PROJECT, TEAM_HELP } from "./teamText";
import type { RowActions } from "./useTeamActions";

export function TeamList({
	people,
	emptyText,
	viewerId,
	actionsOf,
}: {
	people: readonly TeamPerson[];
	emptyText: string;
	viewerId: string;
	actionsOf: (person: TeamPerson) => RowActions | undefined;
}) {
	const headingId = useId();
	return (
		<section aria-labelledby={headingId} className="grid gap-(--space-3)">
			<HelpTip
				section={ON_PROJECT}
				title={
					<span className="flex items-baseline gap-(--space-2)">
						<h2 id={headingId} className="text-lg font-semibold tracking-tight">
							{ON_PROJECT}
						</h2>
						<span className="text-base text-muted-foreground tabular-nums">
							<span aria-hidden="true">{people.length}</span>
							<span className="sr-only">{peopleCountText(people.length)}</span>
						</span>
					</span>
				}
			>
				{TEAM_HELP}
			</HelpTip>
			{people.length > 0 ? (
				<ul className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)">
					{people.map((person) => (
						<TeamRow
							key={person.userId}
							person={person}
							you={person.userId === viewerId}
							actions={actionsOf(person)}
						/>
					))}
				</ul>
			) : (
				<p className="text-sm text-muted-foreground">{emptyText}</p>
			)}
		</section>
	);
}
