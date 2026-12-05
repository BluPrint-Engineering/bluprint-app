import { useRouteContext } from "@tanstack/react-router";
import { useRef, useState } from "react";
import {
	readStructureDraft,
	structureDraftKey,
} from "../../structureDraftStore";

export interface DraftStorage {
	key: string;
	stored: ReturnType<typeof readStructureDraft>;
	staleRef: React.RefObject<boolean>;
}

export function useDraftStorage(
	projectId: string,
	towerId: string | undefined,
): DraftStorage {
	const { session } = useRouteContext({ from: "/_authenticated" });
	const key = structureDraftKey(session.user.id, projectId, towerId);
	const [stored] = useState(() => readStructureDraft(key));
	const staleRef = useRef(false);
	return { key, stored, staleRef };
}
