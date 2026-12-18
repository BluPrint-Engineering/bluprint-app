import { useState } from "react";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { acceptPinComment, acceptPinEdit } from "@/features/pins";

export type PinSelection = ReturnType<typeof usePinSelection>;

export function usePinSelection() {
	const editDraft = useSessionDraft("update-pin", acceptPinEdit);
	const commentDraft = useSessionDraft("comment-pin", acceptPinComment);
	const clearComment = useClearSessionDraft("comment-pin");
	const clearEdit = useClearSessionDraft("update-pin");
	const [selectedId, setSelectedId] = useState<string | null>(
		editDraft?.pinId ?? commentDraft?.pinId ?? null,
	);
	const [editing, setEditing] = useState(editDraft !== undefined);
	return {
		selectedId,
		editing,
		open(id: string) {
			if (id !== selectedId) clearComment();
			clearEdit();
			setSelectedId(id);
			setEditing(false);
		},
		close() {
			clearComment();
			clearEdit();
			setSelectedId(null);
			setEditing(false);
		},
		edit: () => setEditing(true),
		leaveEdit() {
			clearEdit();
			setEditing(false);
		},
	};
}
