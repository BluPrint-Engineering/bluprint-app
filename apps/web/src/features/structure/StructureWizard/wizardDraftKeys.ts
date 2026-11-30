const TOWER_KEY = "tower-";
let towerKeys = 0;
export const nextTowerKey = () => `${TOWER_KEY}${++towerKeys}`;

const RANGE_KEY = "range-";
let rangeKeys = 0;
export const nextRangeKey = () => `${RANGE_KEY}${++rangeKeys}`;

const TYPOLOGY_KEY = "typology-";
let typeKeys = 0;
export const nextTypologyKey = () => `${TYPOLOGY_KEY}${++typeKeys}`;

const RULE_KEY = "rule-";
let ruleKeys = 0;
export const nextRuleKey = () => `${RULE_KEY}${++ruleKeys}`;

function highestKey(items: { key: string }[], prefix: string): number {
	return Math.max(
		0,
		...items.map(({ key }) =>
			key.startsWith(prefix) ? Number(key.slice(prefix.length)) || 0 : 0,
		),
	);
}

export function reserveStoredKeys(
	towers: { key: string; ranges: { key: string }[] }[],
	typologies: { key: string }[],
	rules: { key: string }[],
): void {
	towerKeys = Math.max(towerKeys, highestKey(towers, TOWER_KEY));
	rangeKeys = Math.max(
		rangeKeys,
		highestKey(
			towers.flatMap((tower) => tower.ranges),
			RANGE_KEY,
		),
	);
	typeKeys = Math.max(typeKeys, highestKey(typologies, TYPOLOGY_KEY));
	ruleKeys = Math.max(ruleKeys, highestKey(rules, RULE_KEY));
}
