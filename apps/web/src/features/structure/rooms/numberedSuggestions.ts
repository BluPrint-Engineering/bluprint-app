import type {
	RoomSuggestionGroupId,
	RoomSuggestions,
} from "../components/roomSuggestions";

export interface NumberedSuggestionGroup {
	id: RoomSuggestionGroupId;
	items: { name: string; index: number | undefined }[];
}

export function numberedSuggestions({ groups, add }: RoomSuggestions): {
	choices: string[];
	numbered: NumberedSuggestionGroup[];
} {
	const choices = [
		...groups.flatMap((group) => (group.id === "present" ? [] : group.names)),
		...(add === undefined ? [] : [add]),
	];
	let next = 0;
	const numbered = groups.map((group) => ({
		...group,
		items: group.names.map((name) => ({
			name,
			index: group.id === "present" ? undefined : next++,
		})),
	}));
	return { choices, numbered };
}
