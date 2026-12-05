import { useRef, useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { useCopyTypologyMutation } from "../../api/typologies";
import { plural } from "../../plural";
import { type CopyTarget, copyRequest, keptCopyTarget } from "./copyTarget";

export function useTypologyCopy(
	projectId: string,
	onCopied: (id: string) => void,
) {
	const keptCopy = useSessionDraft("copy-typology", keptCopyTarget);
	const copy = useCopyTypologyMutation(projectId);
	const clearCopyDraft = useClearSessionDraft("copy-typology");
	const [copying, setCopying] = useState<CopyTarget | undefined>(keptCopy);
	const copiedId = useRef<string>(undefined);

	function closeCopy() {
		clearCopyDraft();
		setCopying(undefined);
	}

	async function confirmCopy(target: CopyTarget, name: string) {
		const created = await copy.mutateAsync(copyRequest(target, name));
		copiedId.current = created.id;
		onCopied(created.id);
		toast.success(
			`${created.name} criada com ${plural(created.rooms.length, "cômodo", "cômodos")}.`,
		);
		closeCopy();
	}

	return { copying, setCopying, copiedId, closeCopy, confirmCopy };
}
