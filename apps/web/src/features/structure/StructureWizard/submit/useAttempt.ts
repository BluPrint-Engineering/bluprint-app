import { useRef, useState } from "react";
import { uuidV7 } from "@/lib/uuidV7";
import { useRecreateStructureMutation } from "../../api/structure";
import {
	readStructureDraft,
	writeStructureDraft,
} from "../../structureDraftStore";
import type { DraftStorage } from "../draft/useDraftStorage";
import { STRUCTURE_DRAFT_VERSION } from "../draft/wizardDraftFormat";

export type Submission = "editing" | "sending" | "uncertain" | "checking";

export function useAttempt(projectId: string, storage: DraftStorage) {
	const { key, stored, staleRef } = storage;
	const [submission, setSubmission] = useState<Submission>(
		stored?.attempt ? "checking" : "editing",
	);
	const create = useRecreateStructureMutation(projectId, () => {
		if (staleRef.current) return;
		const current = readStructureDraft(key);
		if (current)
			writeStructureDraft(key, {
				version: STRUCTURE_DRAFT_VERSION,
				draft: current.draft,
			});
	});
	const ids = useRef(
		new Map<string, string>(Object.entries(stored?.attempt?.ids ?? {})),
	);
	const firstLocationId = useRef(stored?.attempt?.firstLocationId);

	function idFor(name: string) {
		let id = ids.current.get(name);
		if (id === undefined) {
			id = uuidV7();
			ids.current.set(name, id);
		}
		return id;
	}

	function reset() {
		ids.current = new Map();
		create.reset();
	}

	return {
		submission,
		setSubmission,
		create,
		ids,
		firstLocationId,
		idFor,
		reset,
	};
}

export type Attempt = ReturnType<typeof useAttempt>;
