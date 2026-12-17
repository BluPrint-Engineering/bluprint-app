import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { uuidV7 } from "@/lib/uuidV7";
import type { PlanDraft } from "../../api/createPlan";
import { useCreatePlanMutation } from "../../api/createPlan";
import type { PageArea } from "../../pdf/pageArea";
import { WHOLE_PAGE } from "../../pdf/pageArea";
import { cropImage } from "../Crop/cropImage";
import type { OpenedFile } from "../file/openedFile";
import { imageToSave } from "./fitPlanImage";
import { planImageKey } from "./planImageKey";
import { type PlanSaveFailure, planSaveFailure } from "./saveFailure";
import { type SaveLocation, savedNotice } from "./saveLabel";

function redrawWholeImage(opened: OpenedFile, crop: PageArea | null) {
	if (opened.kind !== "image" || crop) return null;
	return (signal: AbortSignal) =>
		cropImage(opened.file, opened.image.url, WHOLE_PAGE, signal).then(
			(drawn) => drawn.blob,
		);
}

export function usePlanSave(input: {
	projectId: string;
	draft: PlanDraft | undefined;
	opened: OpenedFile | null;
	page: number | null;
	crop: PageArea | null;
	image: Blob | null;
	name: string;
	disciplineId: string;
	locationIds: string[];
	locations: SaveLocation[];
	canSave: boolean;
	onAnotherPage: () => void;
}) {
	const key = planImageKey(input.opened, input.page, input.crop);
	const held = useRef({ key: "", id: "" });
	if (held.current.key !== key) {
		const restored =
			input.draft?.imageKey === key && key !== ""
				? input.draft.fileId
				: undefined;
		held.current = { key, id: restored ?? uuidV7() };
	}
	const [failure, setFailure] = useState<PlanSaveFailure | null>(null);
	const [failureFor, setFailureFor] = useState(key);
	if (failureFor !== key) {
		setFailureFor(key);
		setFailure(null);
	}
	const [savedKey, setSavedKey] = useState<string | null>(null);
	const [fitting, setFitting] = useState(false);
	const saveKey = `${input.name}|${input.disciplineId}|${input.locationIds.join(",")}|${key}`;
	const saved = savedKey === saveKey;
	const live = useRef(key);
	live.current = key;
	const abort = useRef<AbortController | null>(null);
	useEffect(() => () => abort.current?.abort(), []);
	const mutation = useCreatePlanMutation(input.projectId);

	async function save() {
		const opened = input.opened;
		const image = input.image;
		if (!opened || !image || !input.canSave || saved) return;
		const started = key;
		const fileId = held.current.id;
		abort.current?.abort();
		const controller = new AbortController();
		abort.current = controller;
		setFailure(null);
		setFitting(true);
		try {
			const bytes = await imageToSave(
				image,
				redrawWholeImage(opened, input.crop),
				controller.signal,
			);
			if (live.current !== started) return;
			mutation.mutate(
				{
					name: input.name.trim(),
					disciplineId: input.disciplineId,
					locationIds: input.locationIds,
					fileId,
					page: input.page,
					crop: input.crop,
					imageKey: started,
					image: bytes,
				},
				{
					onSuccess: () => {
						if (live.current !== started) return;
						held.current = { key: started, id: uuidV7() };
						setSavedKey(saveKey);
						toast(savedNotice(input.locations), {
							id: "plan-saved",
							// Sonner keeps a key it does not receive, so an image save would keep Outra página.
							action:
								opened.kind === "pdf"
									? {
											label: "Outra página",
											onClick: input.onAnotherPage,
										}
									: undefined,
						});
					},
					onError: (error) => {
						if (live.current !== started) return;
						setFailure(planSaveFailure(error));
					},
				},
			);
		} catch (error) {
			if (live.current !== started || controller.signal.aborted) return;
			setFailure(planSaveFailure(error));
		} finally {
			if (live.current === started) setFitting(false);
		}
	}

	return {
		failure,
		saving: fitting || mutation.isPending,
		saved,
		save: () => void save(),
	};
}
