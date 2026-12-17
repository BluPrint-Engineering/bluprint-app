import { useQuery } from "@tanstack/react-query";
import { useRouteContext, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import {
	screenPath,
	useClearSessionDraft,
	useSessionDraft,
} from "@/features/auth";
import { readSessionDraft } from "@/features/auth/sessionDraft";
import {
	disciplinesQueryOptions,
	structureQueryOptions,
} from "@/features/structure/api/reads";
import { acceptPlanDraft, type PlanDraft } from "../../api/createPlan";
import { locationPlansQueryOptions } from "../../api/plans";
import type { PageArea } from "../../pdf/pageArea";
import type { OpenedFile } from "../file/openedFile";
import { dropKeptPlanFile, keptPlanFile } from "./keptPlanFile";
import type { PlanSave } from "./PlanDetails";
import { usePlanFields } from "./usePlanFields";
import { usePlanSave } from "./usePlanSave";

export function useReopenKeptPlan(
	projectId: string,
	draft: PlanDraft | undefined,
	reopen: (
		file: File,
		restored: { page: number | null; crop: PageArea | null },
	) => Promise<void>,
) {
	const { session } = useRouteContext({ from: "/_authenticated" });
	const path = useRouterState({
		select: (state) => screenPath(state.location),
	});
	const accountId = session.user.id;
	useEffect(() => {
		if (!draft) return;
		const file = keptPlanFile(projectId);
		if (file) {
			void reopen(file, { page: draft.page, crop: draft.crop });
		}
	}, [draft, projectId, reopen]);
	useEffect(() => {
		if (!draft) dropKeptPlanFile(projectId);
		return () => {
			if (!readSessionDraft(accountId, path)) dropKeptPlanFile(projectId);
		};
	}, [accountId, path, projectId, draft]);
}

export function usePlanDetails(input: {
	projectId: string;
	origin: string | undefined;
	disciplineFromSearch: string | undefined;
	opened: OpenedFile | null;
	page: number | null;
	crop: PageArea | null;
	image: Blob | null;
	cropFailed: boolean;
	onAnotherPage: () => void;
	onCancel: () => void;
}) {
	const draft = useSessionDraft("create-plan", acceptPlanDraft);
	const clearDraft = useClearSessionDraft("create-plan");
	const structure = useQuery(structureQueryOptions(input.projectId));
	const disciplines = useQuery(disciplinesQueryOptions(input.projectId));
	const plans = useQuery({
		...locationPlansQueryOptions(input.projectId, input.origin ?? ""),
		enabled: input.origin !== undefined,
	});
	const pageTitle =
		input.opened?.kind === "pdf" && input.page !== null
			? (input.opened.pdf.titles[input.page - 1] ?? null)
			: null;
	const fields = usePlanFields({
		draft,
		fileName: input.opened?.file.name ?? "",
		pageTitle,
		page: input.opened?.kind === "pdf" ? input.page : null,
		ready:
			input.opened !== null &&
			!input.cropFailed &&
			(input.opened.kind === "image" || input.page !== null),
		origin: input.origin,
		disciplineFromSearch: input.disciplineFromSearch,
		catalog: disciplines.data?.items,
		structure: structure.data,
		plans: plans.data?.items,
	});
	const saving = usePlanSave({
		projectId: input.projectId,
		draft,
		opened: input.opened,
		page: input.page,
		crop: input.crop,
		image: input.image,
		name: fields.name,
		disciplineId: fields.disciplineId,
		locationIds: fields.locationIds,
		locations: fields.locations,
		canSave: fields.canSave,
		onAnotherPage: input.onAnotherPage,
	});
	const save: PlanSave = {
		label: fields.label,
		disabled: !fields.canSave || input.image === null || saving.saved,
		saving: saving.saving,
		failure: saving.failure,
		onSave: saving.save,
		onCancel: () => {
			if (saving.saving) return;
			clearDraft();
			input.onCancel();
		},
	};
	return {
		draft,
		name: fields.name,
		hint: fields.hint,
		onName: fields.onName,
		disciplines: fields.rows,
		disciplineId: fields.disciplineId,
		onDiscipline: fields.onDiscipline,
		replaced: fields.replaced,
		structure: structure.data,
		locationIds: fields.locationIds,
		onLocations: fields.onLocations,
		locationCount: fields.locations.length,
		save,
	};
}
