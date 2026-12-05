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

const AREA_KEY = "area-";
let areaKeys = 0;
export const nextAreaKey = () => `${AREA_KEY}${++areaKeys}`;

const ADJUSTMENT_KEY = "adjustment-";
let adjustmentKeys = 0;
export const nextAdjustmentKey = () => `${ADJUSTMENT_KEY}${++adjustmentKeys}`;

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
	areas: { key: string }[],
	adjustments: { key: string }[],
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
	areaKeys = Math.max(areaKeys, highestKey(areas, AREA_KEY));
	adjustmentKeys = Math.max(
		adjustmentKeys,
		highestKey(adjustments, ADJUSTMENT_KEY),
	);
}
