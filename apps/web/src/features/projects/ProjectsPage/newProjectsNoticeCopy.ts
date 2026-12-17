import type { NewProject } from "@bluprint/shared";

export function uniqueAdders(projects: readonly NewProject[]): string[] {
	const names: string[] = [];
	for (const project of projects) {
		if (!names.includes(project.addedBy)) names.push(project.addedBy);
	}
	return names;
}

export function joinedNames(names: readonly string[]): string {
	if (names.length <= 1) return names[0] ?? "";
	const last = names[names.length - 1] ?? "";
	return `${names.slice(0, -1).join(", ")} e ${last}`;
}
