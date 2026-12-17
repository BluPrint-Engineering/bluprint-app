type Kept = { projectId: string; file: File };

let kept: Kept | null = null;

export function keepPlanFile(projectId: string, file: File) {
	kept = { projectId, file };
}

export function keptPlanFile(projectId: string): File | null {
	return kept?.projectId === projectId ? kept.file : null;
}

export function dropKeptPlanFile(projectId: string) {
	if (kept?.projectId === projectId) kept = null;
}
