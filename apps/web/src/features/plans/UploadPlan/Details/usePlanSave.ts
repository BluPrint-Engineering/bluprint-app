import { useRef, useState } from "react";
import { toast } from "sonner";
import { uuidV7 } from "@/lib/uuidV7";
import type { PlanDraft } from "../../api/createPlan";
import { useCreatePlanMutation } from "../../api/createPlan";
import type { PageArea } from "../../pdf/pageArea";
import type { OpenedFile } from "../file/openedFile";
import { planImage } from "./planImage";
import { type PlanSaveFailure, planSaveFailure } from "./saveFailure";
import { type SaveLocation, savedNotice } from "./saveLabel";

export function usePlanSave(input: {
	projectId: string;
	draft: PlanDraft | undefined;
	opened: OpenedFile | null;
	page: number | null;
	crop: PageArea | null;
	name: string;
	disciplineId: string;
	locationIds: string[];
	locations: SaveLocation[];
	canSave: boolean;
	onAnotherPage: () => void;
}) {
	const fileId = useRef(input.draft?.fileId ?? uuidV7());
	const [rendering, setRendering] = useState(false);
	const [failure, setFailure] = useState<PlanSaveFailure | null>(null);
	const [savedKey, setSavedKey] = useState<string | null>(null);
	const mutation = useCreatePlanMutation(input.projectId);
	const key = `${input.name}|${input.disciplineId}|${input.locationIds.join(",")}|${input.page ?? ""}`;
	const saved = savedKey === key;

	async function save() {
		if (!input.opened || !input.canSave || saved) return;
		setFailure(null);
		setRendering(true);
		try {
			const opened = input.opened;
			const image = await planImage(
				opened,
				input.page,
				input.crop,
				new AbortController().signal,
			);
			mutation.mutate(
				{
					name: input.name.trim(),
					disciplineId: input.disciplineId,
					locationIds: input.locationIds,
					fileId: fileId.current,
					image,
				},
				{
					onSuccess: () => {
						fileId.current = uuidV7();
						setSavedKey(key);
						toast(savedNotice(input.locations), {
							id: "plan-saved",
							...(opened.kind === "pdf" && {
								action: { label: "Outra página", onClick: input.onAnotherPage },
							}),
						});
					},
					onError: (error) => setFailure(planSaveFailure(error)),
				},
			);
		} catch (error) {
			setFailure(planSaveFailure(error));
		} finally {
			setRendering(false);
		}
	}

	return {
		failure,
		saving: rendering || mutation.isPending,
		saved,
		save: () => void save(),
	};
}
