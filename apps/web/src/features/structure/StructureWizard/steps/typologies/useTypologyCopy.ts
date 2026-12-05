import { useEffect, useRef, useState } from "react";
import type { CatalogTypology } from "../../draft/typologyCatalog";
import type { Edit } from "../../draft/useWizardDraft";
import { withCopiedTypology } from "../../draft/wizardDraftEdits";
import { typologyCardId } from "./TypologyCard";

export function useTypologyCopy(edit: Edit) {
	const [copying, setCopying] = useState<CatalogTypology>();
	const copyOpener = useRef<HTMLElement | null>(null);
	const copiedKey = useRef<string | undefined>(undefined);
	const [focusKey, setFocusKey] = useState<string>();

	useEffect(() => {
		if (focusKey === undefined) return;
		const card = document.getElementById(typologyCardId(focusKey));
		card?.focus();
		if (card) setFocusKey(undefined);
	}, [focusKey]);

	function openCopy(typology: CatalogTypology, opener: HTMLElement) {
		copyOpener.current = opener;
		setCopying({ ...typology, rooms: [...typology.rooms] });
	}

	function confirmCopy(source: CatalogTypology, name: string) {
		edit((current) => {
			const next = withCopiedTypology(current, source, name);
			const key = next.typologies.at(-1)?.key;
			copiedKey.current = key;
			if (key) setFocusKey(key);
			return next;
		});
		setCopying(undefined);
		return Promise.resolve();
	}

	function copyReturnFocus() {
		const key = copiedKey.current;
		copiedKey.current = undefined;
		if (key) return document.getElementById(typologyCardId(key));
		return copyOpener.current;
	}

	return {
		copying,
		openCopy,
		confirmCopy,
		closeCopy: () => setCopying(undefined),
		copyReturnFocus,
	};
}
