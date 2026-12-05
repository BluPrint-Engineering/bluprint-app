import type { TowerDraft, WizardDraft } from "../../draft/wizardDraftFormat";

export type CreateCommonType = (
	select: HTMLSelectElement,
	apply: (draft: WizardDraft, key: string) => WizardDraft,
) => void;

export const withTowerPatch = (
	draft: WizardDraft,
	index: number,
	patch: Partial<TowerDraft>,
): WizardDraft => ({
	...draft,
	towers: draft.towers.map((other, at) =>
		at === index ? { ...other, ...patch } : other,
	),
});
