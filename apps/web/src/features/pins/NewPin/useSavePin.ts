import type { Pin } from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
	RestoredPhotosUnavailable,
	useCreatePinMutation,
} from "../api/createPin";
import { useUpdateSavedPinMutation } from "../api/updateSavedPin";
import {
	type NewPinSetup,
	type NewPinValues,
	type PinDraft,
	toSubmission,
} from "./newPinValues";
import { keepPhotos } from "./restorePin";
import {
	changesFrom,
	differencesFrom,
	type SavedDifferences,
	savedNotice,
} from "./savedVersion";
import { type SaveFailure, saveFailureOf } from "./saveFailure";

export type Alerted = Extract<SaveFailure, { kind: "alert" }>;

export interface SavedEarlier {
	pin: Pin;
	notice: string;
}

export type SaveOutcome =
	| Extract<SaveFailure, { kind: "field" }>
	| { kind: "photos-unavailable"; photoIds: readonly string[] }
	| { kind: "saved-earlier"; pin: Pin; differences: SavedDifferences }
	| null;

export interface SavePinProps {
	projectId: string;
	draft: PinDraft;
	setup: NewPinSetup;
	onSaved: () => void;
	onCancel: () => void;
}

export function useSavePin({
	projectId,
	draft,
	setup,
	onSaved,
	onCancel,
}: SavePinProps) {
	const queryClient = useQueryClient();
	const create = useCreatePinMutation(projectId);
	const update = useUpdateSavedPinMutation(projectId);
	const [failure, setFailure] = useState<Alerted | null>(null);
	const [saved, setSaved] = useState<SavedEarlier | null>(null);

	function done(message: string): null {
		toast.success(message);
		onSaved();
		return null;
	}

	async function send(values: NewPinValues): Promise<SaveOutcome> {
		const sent = toSubmission({ values, draft, setup });
		if (saved) {
			const { pin } = saved;
			const changed = differencesFrom(pin, sent);
			if (!changed.fields && !changed.point) {
				return done(`Pin ${pin.number} salvo.`);
			}
			await update.mutateAsync(changesFrom(pin, sent));
			return done(`Pin ${pin.number} atualizado.`);
		}
		const pin = await create.mutateAsync(sent);
		const differences = differencesFrom(pin, sent);
		if (Object.values(differences).some(Boolean)) {
			setSaved({ pin, notice: savedNotice(pin.number, differences) });
			return { kind: "saved-earlier", pin, differences };
		}
		return done(`Pin ${pin.number} salvo.`);
	}

	async function save(values: NewPinValues): Promise<SaveOutcome> {
		setFailure(null);
		keepPhotos(values.photos);
		try {
			return await send(values);
		} catch (error) {
			if (error instanceof RestoredPhotosUnavailable) {
				return { kind: "photos-unavailable", photoIds: error.photoIds };
			}
			const found = saveFailureOf(error, {
				onGeneral: setup.onGeneral,
				online: navigator.onLine,
			});
			if (found.kind === "field") return found;
			setFailure(found);
			return null;
		}
	}

	function cancel() {
		if (failure?.stalePlan) {
			void queryClient.invalidateQueries({ queryKey: ["plans", projectId] });
		}
		onCancel();
	}

	return {
		save,
		cancel,
		saving: create.isPending || update.isPending,
		failure,
		saved,
	};
}
