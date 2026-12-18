import type { ProjectSummary } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import { organizationUnitsQueryOptions } from "../../account/api";
import {
	availableUnitsOf,
	isProjectDelivered,
	isReservationRefusal,
	reservationDraft,
	useChangeReservationMutation,
	usedUnitsOf,
} from "../api";
import { plural } from "../components/plural";
import {
	aboveFreeMessage,
	belowUsedMessage,
	freeAfter,
	parseUnits,
	remainingIn,
	reservationError,
} from "./reservationRules";

export const SAVE_FAILED =
	"Não foi possível salvar a reserva.\nConfira sua conexão e tente de novo.";
const NOT_CHANGED = "A reserva não foi alterada.";

function refusalMessage(failure: Error) {
	const floor = usedUnitsOf(failure);
	if (floor !== undefined) return belowUsedMessage(floor);
	const available = availableUnitsOf(failure);
	if (available !== undefined) return aboveFreeMessage(available);
	return undefined;
}

interface Options {
	project: ProjectSummary;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSaved?: (() => void) | undefined;
	opener?: string | undefined;
}

function useSaveReservation(
	{ project, open, onOpenChange, onSaved }: Options,
	setRefused: (refusal: string | undefined) => void,
) {
	const shown = useRef(open);
	useEffect(() => {
		shown.current = open;
		return () => {
			shown.current = false;
		};
	}, [open]);
	return useChangeReservationMutation(project.id, {
		saved: (saved) => {
			const { reserved: now } = saved.units;
			toast.success(
				`Reserva de ${saved.name}: ${now} ${plural(now, "unidade", "unidades")}.`,
			);
			onSaved?.();
			if (shown.current) onOpenChange(false);
		},
		failed: (failure) => {
			if (isProjectDelivered(failure)) {
				if (shown.current) onOpenChange(false);
				return;
			}
			const refusal = refusalMessage(failure);
			if (shown.current) setRefused(refusal);
			else toast.error(refusal ? `${NOT_CHANGED}\n${refusal}` : SAVE_FAILED);
		},
	});
}

export function useChangeReservationForm(options: Options) {
	const { project, open, onOpenChange, opener } = options;
	const units = useQuery({ ...organizationUnitsQueryOptions, enabled: open });
	const { used, reserved } = project.units;
	const restored = useSessionDraft("change-reservation", (variables) => {
		const draft = reservationDraft(variables);
		return open && draft && draft.opener === opener
			? String(draft.reserved)
			: undefined;
	});
	const clearDraft = useClearSessionDraft("change-reservation");
	const [typed, setTyped] = useState(restored ?? String(reserved));
	const [touched, setTouched] = useState(false);
	const [refused, setRefused] = useState<string>();
	const change = useSaveReservation(options, setRefused);
	const free = units.data?.free;
	const unitsFailed = free === undefined && firstLoadState(units) === "failed";
	const figures = { used, reserved, free };
	const saving = change.isPending;

	const { reset } = change;
	useEffect(() => {
		if (open || saving) return;
		setTyped(String(reserved));
		setTouched(false);
		setRefused(undefined);
		reset();
	}, [open, saving, reserved, reset]);

	const wanted = parseUnits(typed);
	const invalid = reservationError(figures, wanted);
	const blocked = wanted === undefined || free === undefined || !!invalid;

	const changed = wanted !== undefined && wanted !== reserved;
	return {
		free,
		used,
		saving,
		blocked,
		unitsFailed,
		typed,
		error: refused ?? (touched ? invalid : undefined),
		saveFailed: change.isError && !isReservationRefusal(change.error),
		remaining: remainingIn(figures, wanted),
		remainingBefore: changed ? reserved - used : undefined,
		freeAfter: freeAfter(figures, wanted),
		freeBefore: changed ? free : undefined,
		retryUnits: () => units.refetch(),
		touch: () => setTouched(true),
		type(value: string) {
			setRefused(undefined);
			setTyped(value.replace(/\D/g, ""));
		},
		handleOpenChange(next: boolean) {
			if (saving) return;
			if (!next) clearDraft();
			onOpenChange(next);
		},
		submit() {
			setTouched(true);
			if (blocked || wanted === undefined) return;
			change.mutate({ reserved: wanted, opener });
		},
	};
}
