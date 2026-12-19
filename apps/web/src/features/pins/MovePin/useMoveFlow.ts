import type { Plan } from "@bluprint/shared";
import { useState } from "react";
import { toast } from "sonner";
import {
	type MovablePin,
	type MoveError,
	moveError,
	useMovePinMutation,
} from "../api/movePin";
import {
	MOVE_DELIVERED,
	MOVE_FAILED,
	MOVE_GONE,
	MOVE_INVALID,
	MOVE_UNDO,
	movedText,
	UNDO_FAILED,
	undoneText,
} from "./moveText";

export interface Moving {
	pin: MovablePin;
	to: Plan;
}

export interface MoveFlow {
	moving: Moving | null;
	landedOn: Plan | null;
	release: () => void;
	busy: boolean;
	error: string | null;
	start: (pin: MovablePin, to: Plan) => void;
	cancel: () => void;
	lose: () => void;
	place: (point: { x: number; y: number }) => void;
}

const ERROR_TEXT: Record<MoveError, string> = {
	delivered: MOVE_DELIVERED,
	gone: MOVE_GONE,
	invalid: MOVE_INVALID,
	other: MOVE_FAILED,
};

export function useMoveFlow(
	projectId: string,
	onMoved: (plan: Plan) => void,
): MoveFlow {
	const mutation = useMovePinMutation(projectId);
	const [moving, setMoving] = useState<Moving | null>(null);
	const [landedOn, setLanded] = useState<Plan | null>(null);
	const [error, setError] = useState<string | null>(null);

	function undo(pin: MovablePin, movedTo: Plan) {
		mutation.mutate(
			{
				pin: { ...pin, planId: movedTo.id },
				to: { planId: pin.planId, x: pin.x, y: pin.y },
			},
			{
				onSuccess: () => toast.success(undoneText(pin.number)),
				onError: () => toast.error(UNDO_FAILED),
			},
		);
	}

	return {
		moving,
		landedOn,
		release: () => setLanded(null),
		busy: mutation.isPending,
		error,
		start(pin, to) {
			setError(null);
			setMoving({ pin, to });
		},
		cancel() {
			setError(null);
			setMoving(null);
		},
		lose() {
			setError(null);
			setMoving(null);
			toast.error(MOVE_GONE);
		},
		place({ x, y }) {
			if (!moving || mutation.isPending) return;
			const { pin, to } = moving;
			mutation.mutate(
				{ pin, to: { planId: to.id, x, y } },
				{
					onSuccess: () => {
						setError(null);
						setMoving(null);
						setLanded(to);
						onMoved(to);
						toast(movedText(pin.number, to.name), {
							action: { label: MOVE_UNDO, onClick: () => undo(pin, to) },
						});
					},
					onError: (failure) => setError(ERROR_TEXT[moveError(failure)]),
				},
			);
		},
	};
}
