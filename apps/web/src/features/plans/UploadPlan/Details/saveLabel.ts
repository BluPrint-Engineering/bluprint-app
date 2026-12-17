export type SaveLocation = { name: string; unit: boolean };

function plural(count: number, one: string, many: string) {
	return count === 1 ? one : many;
}

function counted(locations: readonly SaveLocation[]): string {
	const units = locations.every((location) => location.unit);
	const word = units
		? plural(locations.length, "unidade", "unidades")
		: plural(locations.length, "local", "locais");
	return `${locations.length} ${word}`;
}

export function saveButtonLabel(locations: readonly SaveLocation[]): string {
	if (locations.length === 0) return "Salvar";
	const [one] = locations;
	if (locations.length === 1 && one) {
		return one.unit ? `Salvar na ${one.name}` : `Salvar em ${one.name}`;
	}
	return `Salvar em ${counted(locations)}`;
}

export function savedNotice(locations: readonly SaveLocation[]): string {
	const [one] = locations;
	if (locations.length === 1 && one) {
		return one.unit
			? `Planta salva na ${one.name}.`
			: `Planta salva em ${one.name}.`;
	}
	return `Planta salva em ${counted(locations)}.`;
}
