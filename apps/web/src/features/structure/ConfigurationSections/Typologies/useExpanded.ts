import { useState } from "react";

export function useExpanded() {
	const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
	return {
		expanded,
		expand: (id: string) => setExpanded((current) => new Set(current).add(id)),
		toggle: (id: string) =>
			setExpanded((current) => {
				const next = new Set(current);
				if (!next.delete(id)) next.add(id);
				return next;
			}),
	};
}
