import type { TowerAreaDraft, WizardDraft } from "./wizardDraftFormat";

export const AREA_TOWER_FOOTER =
	"Uma torre criada depois também ganha esta área.";

export const TOWER_AREA_TOWER_MESSAGE = "Escolha ao menos uma torre.";

export const towerAreaFieldId = (key: string) => `tower-area-${key}-towers`;

export function chosenTowerKeys(
	towers: TowerAreaDraft["towers"],
	towerKeys: readonly string[],
): string[] {
	if (towers === "all") return [...towerKeys];
	return towerKeys.filter((key) => towers.includes(key));
}

export function coversTower(
	towers: TowerAreaDraft["towers"],
	towerKey: string,
): boolean {
	return towers === "all" || towers.includes(towerKey);
}

export function choiceFromKeys(
	keys: readonly string[],
	towerKeys: readonly string[],
): TowerAreaDraft["towers"] {
	const ordered = towerKeys.filter((key) => keys.includes(key));
	return towerKeys.length > 0 && ordered.length === towerKeys.length
		? "all"
		: ordered;
}

export function towerAreaErrors(
	draft: WizardDraft,
): Partial<Record<string, string>> {
	if (draft.towers.length < 2) return {};
	const keys = draft.towers.map((tower) => tower.key);
	const errors: Partial<Record<string, string>> = {};
	for (const area of draft.towerAreas) {
		if (chosenTowerKeys(area.towers, keys).length === 0) {
			errors[towerAreaFieldId(area.key)] = TOWER_AREA_TOWER_MESSAGE;
		}
	}
	return errors;
}
