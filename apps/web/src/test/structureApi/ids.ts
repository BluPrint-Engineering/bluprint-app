let sequence = 0;
export const nextId = () =>
	`0190b000-0000-7000-8000-${String(++sequence).padStart(12, "0")}`;

export const named = (name: string) => ({ id: nextId(), name });

export const typologyIds = new Map<string, string>();

export function typologyId(name: string): string {
	let id = typologyIds.get(name);
	if (!id) {
		id = nextId();
		typologyIds.set(name, id);
	}
	return id;
}
