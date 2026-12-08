import type { ProjectManager } from "@bluprint/shared";

export function managerName(
	id: string,
	managers: ProjectManager[] | undefined,
): string {
	const manager = managers?.find((candidate) => candidate.id === id);
	return manager?.name ?? (managers ? "Desconhecido" : "…");
}
