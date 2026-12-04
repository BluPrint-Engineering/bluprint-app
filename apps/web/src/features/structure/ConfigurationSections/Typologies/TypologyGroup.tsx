import type { Typology } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { matchesSearch } from "@/utils/matchesSearch";
import { plural } from "../../plural";
import { TYPOLOGIES_SECTION_ID } from "../sectionIds";
import { TypologyEditor } from "./TypologyEditor";
import { TypologyRow } from "./TypologyRow";
import type { Group } from "./typologyGroups";
import type { useTypologyFocus } from "./useTypologyFocus";
import { registerIn } from "./useTypologyFocus";

export interface GroupActions {
	toggle: (id: string) => void;
	editRooms: (typology: Typology) => void;
	copy: (typology: Typology) => void;
	rename: (typology: Typology) => void;
	remove: (typology: Typology) => void;
	create: (group: Group) => void;
	closeEditor: (typology: Typology) => void;
}

interface GroupProps {
	projectId: string;
	group: Group;
	typologies: Typology[];
	editing: string | undefined;
	editable: boolean;
	search: string;
	searching: boolean;
	expanded: ReadonlySet<string>;
	focus: ReturnType<typeof useTypologyFocus>;
	actions: GroupActions;
}

function GroupEntry({
	typology,
	projectId,
	editing,
	editable,
	expanded,
	focus,
	actions,
}: Pick<
	GroupProps,
	"projectId" | "editing" | "editable" | "expanded" | "focus" | "actions"
> & { typology: Typology }) {
	if (typology.id === editing) {
		return (
			<TypologyEditor
				projectId={projectId}
				typology={typology}
				fieldRef={focus.newRoomField}
				onClose={() => actions.closeEditor(typology)}
			/>
		);
	}
	return (
		<TypologyRow
			typology={typology}
			expanded={expanded.has(typology.id)}
			onToggle={() => actions.toggle(typology.id)}
			toggleRef={registerIn(focus.rows.current, typology.id)}
			{...(editable && {
				actions: {
					editRoomsDisabled: editing !== undefined,
					onEditRooms: () => actions.editRooms(typology),
					onCopy: () => actions.copy(typology),
					onRename: () => actions.rename(typology),
					onDelete: () => actions.remove(typology),
					triggerRef: registerIn(focus.triggers.current, typology.id),
				},
			})}
		/>
	);
}

function CreateButton({
	group,
	disabled,
	focus,
	onCreate,
}: {
	group: Group;
	disabled: boolean;
	focus: GroupProps["focus"];
	onCreate: () => void;
}) {
	return (
		<li className="border-t border-border py-(--space-1) pl-(--space-2)">
			<Button
				type="button"
				variant="ghost"
				ref={registerIn(focus.createButtons.current, group.locationType)}
				aria-disabled={disabled || undefined}
				className="text-primary aria-disabled:pointer-events-none aria-disabled:opacity-50"
				onClick={() => {
					if (disabled) return;
					onCreate();
				}}
			>
				<Plus aria-hidden="true" />
				{group.create}
			</Button>
		</li>
	);
}

export function TypologyGroup(props: GroupProps) {
	const { group, typologies, editing, editable, search, searching } = props;
	const all = typologies.filter(
		(typology) => typology.locationType === group.locationType,
	);
	const shown = searching
		? all.filter(
				(typology) =>
					typology.id === editing || matchesSearch(typology.name, search),
			)
		: all;
	const headingId = `${TYPOLOGIES_SECTION_ID}-${group.locationType}`;

	return (
		<section aria-labelledby={headingId} className="-mx-(--card-spacing) grid">
			<div className="flex items-baseline justify-between gap-(--space-2) px-(--space-4) pb-(--space-2)">
				<h4 id={headingId} className="text-base font-semibold">
					{group.title}
				</h4>
				<span className="text-sm text-muted-foreground">
					{plural(all.length, "tipologia", "tipologias")}
				</span>
			</div>
			<ul className="border-t border-border">
				{shown.map((typology) => (
					<li
						key={typology.id}
						className="border-t border-border first:border-t-0"
					>
						<GroupEntry {...props} typology={typology} />
					</li>
				))}
				{shown.length === 0 && (
					<li className="px-(--space-4) py-(--space-3) text-sm text-muted-foreground">
						{searching ? "Nenhuma tipologia com esse nome." : group.empty}
					</li>
				)}
				{editable && !searching && (
					<CreateButton
						group={group}
						disabled={editing !== undefined}
						focus={props.focus}
						onCreate={() => props.actions.create(group)}
					/>
				)}
			</ul>
		</section>
	);
}
