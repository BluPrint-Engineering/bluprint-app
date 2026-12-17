import type { Discipline } from "@bluprint/shared";

export function pinColorOf(catalog: readonly Discipline[] | undefined) {
	const colors = new Map(catalog?.map(({ id, color }) => [id, color]));
	return (disciplineId: string) =>
		colors.get(disciplineId) ?? "var(--muted-foreground)";
}
