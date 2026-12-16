import type { Contractor } from "@bluprint/shared";
import { useEffect, useRef, useState } from "react";

export interface FocusWish {
	contractorId: string;
	active: boolean;
	on: "row" | "menu";
}

export function useRowFocus(contractors: readonly Contractor[]) {
	const rows = useRef(new Map<string, HTMLButtonElement>());
	const menus = useRef(new Map<string, HTMLButtonElement>());
	const create = useRef<HTMLButtonElement>(null);
	const [wish, setWish] = useState<FocusWish>();

	useEffect(() => {
		if (!wish) return;
		const contractor = contractors.find(({ id }) => id === wish.contractorId);
		if (contractor?.active !== wish.active) return;
		(wish.on === "row" ? rows : menus).current.get(wish.contractorId)?.focus();
		setWish(undefined);
	}, [wish, contractors]);

	function keep(map: Map<string, HTMLButtonElement>, id: string) {
		return (element: HTMLButtonElement | null) => {
			if (!element) return;
			map.set(id, element);
			return () => {
				if (map.get(id) === element) map.delete(id);
			};
		};
	}

	return {
		create,
		row: (id: string) => rows.current.get(id),
		menu: (id: string) => menus.current.get(id),
		rowRef: (id: string) => keep(rows.current, id),
		menuRef: (id: string) => keep(menus.current, id),
		focusWhen: setWish,
	};
}
