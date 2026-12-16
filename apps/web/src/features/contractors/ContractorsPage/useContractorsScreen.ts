import type { Contractor } from "@bluprint/shared";
import { useState } from "react";
import { toast } from "sonner";
import { useSessionDraft } from "@/features/auth";
import { isProjectDelivered } from "@/features/projects/api";
import { isContractorGone, useSetActiveMutation } from "../api";
import type { RowActions } from "./ContractorRow";
import {
	deactivatedText,
	reactivatedText,
	reactivateFailedText,
} from "./contractorsText";
import {
	type FormTarget,
	restoredCreation,
	restoredUpdate,
} from "./form/contractorTarget";
import { useRowFocus } from "./useRowFocus";

function useRestoredTarget(contractors: readonly Contractor[]) {
	const created = useSessionDraft("create-contractor", restoredCreation);
	const updated = useSessionDraft("update-contractor", restoredUpdate);
	if (created) return { mode: "create" } as const;
	const contractor = contractors.find(({ id }) => id === updated?.contractorId);
	return contractor && updated
		? ({ mode: "edit", contractor, entry: updated.entry } as const)
		: undefined;
}

function isRefusal(error: unknown) {
	return isProjectDelivered(error) || isContractorGone(error);
}

export function useContractorsScreen(
	projectId: string,
	contractors: readonly Contractor[],
) {
	const focus = useRowFocus(contractors);
	const restored = useRestoredTarget(contractors);
	const [form, setForm] = useState<FormTarget | undefined>(restored);
	const [deactivating, setDeactivating] = useState<Contractor>();
	const deactivate = useSetActiveMutation(projectId);
	const reactivate = useSetActiveMutation(projectId);

	function confirmDeactivate() {
		if (!deactivating || deactivate.isPending) return;
		const { id, name } = deactivating;
		deactivate.mutate(
			{ contractorId: id, active: false },
			{
				onSuccess: () => {
					toast.success(deactivatedText(name));
					focus.focusWhen({ contractorId: id, active: false, on: "menu" });
					setDeactivating(undefined);
				},
				onError: (error) => {
					if (isRefusal(error)) setDeactivating(undefined);
				},
			},
		);
	}

	function startReactivate({ id, name }: Contractor) {
		reactivate.mutate(
			{ contractorId: id, active: true },
			{
				onSuccess: () => {
					toast.success(reactivatedText(name));
					focus.focusWhen({ contractorId: id, active: true, on: "menu" });
				},
				onError: (error) => {
					if (!isRefusal(error)) toast.error(reactivateFailedText(name));
				},
			},
		);
	}

	const actionsOf = (contractor: Contractor): RowActions => ({
		onEdit: (entry) => setForm({ mode: "edit", contractor, entry }),
		onDeactivate: () => {
			deactivate.reset();
			setDeactivating(contractor);
		},
		onReactivate: () => startReactivate(contractor),
		rowRef: focus.rowRef(contractor.id),
		menuRef: focus.menuRef(contractor.id),
	});

	function formOpener(target: FormTarget) {
		if (target.mode === "create") return focus.create.current;
		return target.entry === "row"
			? focus.row(target.contractor.id)
			: focus.menu(target.contractor.id);
	}

	return {
		focus,
		form,
		deactivating,
		deactivation: {
			pending: deactivate.isPending,
			failed: deactivate.isError && !isRefusal(deactivate.error),
		},
		actionsOf,
		openCreate: () => setForm({ mode: "create" }),
		closeForm: () => setForm(undefined),
		formOpener,
		confirmDeactivate,
		closeDeactivate: () => setDeactivating(undefined),
	};
}
