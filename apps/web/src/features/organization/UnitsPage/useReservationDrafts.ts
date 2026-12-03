import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import {
	belowUsedOf,
	deliveredMeanwhile,
	overContractedBy,
	useUpdateReservationsMutation,
} from "../api";
import { type Drafts, digitsOnly, type Touched } from "./reservationDrafts";

export type Failure =
	| { kind: "generic" }
	| { kind: "over-contracted"; excess: number }
	| { kind: "delivered"; name: string };

interface Row {
	projectId: string;
	value: number | undefined;
}

function reservationFields(variables: unknown): Drafts | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("items" in variables) || !Array.isArray(variables.items)) {
		return undefined;
	}
	const drafts: Record<string, string> = {};
	for (const item of variables.items) {
		if (typeof item !== "object" || item === null) return undefined;
		if (!("projectId" in item) || !("reserved" in item)) return undefined;
		if (
			typeof item.projectId !== "string" ||
			typeof item.reserved !== "number"
		) {
			return undefined;
		}
		drafts[item.projectId] = String(item.reserved);
	}
	return drafts;
}

function refusalOf(
	error: Error,
	items: { projectId: string; name: string }[],
	set: {
		touched: Dispatch<SetStateAction<Touched>>;
		drafts: Dispatch<SetStateAction<Drafts>>;
		failure: (failure: Failure) => void;
	},
) {
	const below = belowUsedOf(error);
	const over = overContractedBy(error);
	const delivered = deliveredMeanwhile(error);
	if (below) {
		set.touched((previous) => ({
			...previous,
			...Object.fromEntries(below.map(({ projectId }) => [projectId, true])),
		}));
	} else if (over !== undefined) {
		set.failure({ kind: "over-contracted", excess: over });
	} else if (delivered) {
		const { projectId } = delivered;
		const name = items.find((row) => row.projectId === projectId)?.name;
		set.drafts((previous) =>
			Object.fromEntries(
				Object.entries(previous).filter(([id]) => id !== projectId),
			),
		);
		set.failure(name ? { kind: "delivered", name } : { kind: "generic" });
	} else {
		set.failure({ kind: "generic" });
	}
}

export function useReservationDrafts() {
	const update = useUpdateReservationsMutation();
	const restored = useSessionDraft("update-reservations", reservationFields);
	const clearDraft = useClearSessionDraft("update-reservations");
	const [drafts, setDrafts] = useState<Drafts>(restored ?? {});
	const [touched, setTouched] = useState<Touched>({});
	const [failure, setFailure] = useState<Failure>();

	return {
		drafts,
		touched,
		failure,
		saving: update.isPending,
		type(projectId: string, typed: string) {
			setDrafts((previous) => ({
				...previous,
				[projectId]: digitsOnly(typed),
			}));
			setFailure(undefined);
		},
		blur(projectId: string) {
			setTouched((previous) => ({ ...previous, [projectId]: true }));
			setDrafts((previous) => {
				const typed = previous[projectId];
				return typed
					? { ...previous, [projectId]: String(Number(typed)) }
					: previous;
			});
		},
		discard() {
			clearDraft();
			setDrafts({});
			setTouched({});
			setFailure(undefined);
		},
		save(changedRows: Row[], items: { projectId: string; name: string }[]) {
			setFailure(undefined);
			update.mutate(
				{
					items: changedRows.flatMap(({ projectId, value }) =>
						value === undefined ? [] : [{ projectId, reserved: value }],
					),
				},
				{
					onSuccess: () => {
						setDrafts({});
						setTouched({});
						toast.success("Reservas salvas.");
					},
					onError: (error) =>
						refusalOf(error, items, {
							touched: setTouched,
							drafts: setDrafts,
							failure: setFailure,
						}),
				},
			);
		},
	};
}
