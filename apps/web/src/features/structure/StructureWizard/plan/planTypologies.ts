import {
	type NewTypology,
	type TypologyLocationType,
	tidyLocationName,
} from "@bluprint/shared";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import type { PlanTypologyCount } from "./planTypes";

export interface KnownTypology {
	id: string;
	name: string;
	locationType: TypologyLocationType;
}

export interface PlanTypologies {
	names: ReadonlyMap<string, string>;
	resolvedId: (key: string | null, kind: TypologyLocationType) => string | null;
}

const typologyIdKey = (key: string) => `typology:${key}`;

export function typologyLookup(
	draft: WizardDraft,
	idFor: (key: string) => string,
	known: readonly KnownTypology[],
): PlanTypologies {
	const names = new Map<string, string>([
		...known.map(({ id, name }) => [id, tidyLocationName(name)] as const),
		...draft.typologies.map(
			({ key, name }) => [key, tidyLocationName(name)] as const,
		),
	]);
	const knownById = new Map(known.map((typology) => [typology.id, typology]));
	const resolvedId = (
		key: string | null,
		kind: TypologyLocationType,
	): string | null => {
		if (key === null) return null;
		const drafted = draft.typologies.find((typology) => typology.key === key);
		if (drafted) {
			return drafted.locationType === kind ? idFor(typologyIdKey(key)) : null;
		}
		const stored = knownById.get(key);
		return stored?.locationType === kind ? key : null;
	};
	return { names, resolvedId };
}

export const newTypologies = (
	draft: WizardDraft,
	idFor: (key: string) => string,
	names: ReadonlyMap<string, string>,
): NewTypology[] =>
	draft.typologies.map(({ key, rooms, locationType }) => ({
		id: idFor(typologyIdKey(key)),
		name: names.get(key) ?? "",
		locationType,
		rooms: rooms.map((name, at) => ({
			id: idFor(`${typologyIdKey(key)}:room:${at}`),
			name,
		})),
	}));

export const typologyCounts = (
	draft: WizardDraft,
	known: readonly KnownTypology[],
	names: ReadonlyMap<string, string>,
	typedUnits: ReadonlyMap<string, number>,
): PlanTypologyCount[] =>
	[...known.map(({ id }) => id), ...draft.typologies.map(({ key }) => key)]
		.filter((key) => typedUnits.has(key))
		.map((key) => ({
			key,
			name: names.get(key) ?? "",
			units: typedUnits.get(key) ?? 0,
		}));
