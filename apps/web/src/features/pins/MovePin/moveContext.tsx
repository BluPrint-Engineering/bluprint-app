import type { Plan } from "@bluprint/shared";
import { createContext, use } from "react";
import type { MovablePin } from "../api/movePin";

export interface PinMoveOptions {
	targetsOf: (pin: MovablePin & { disciplineId: string }) => Plan[];
	start: (pin: MovablePin, to: Plan) => void;
}

const PinMoveContext = createContext<PinMoveOptions | null>(null);

export const PinMoveProvider = PinMoveContext.Provider;

export function usePinMoveOptions() {
	return use(PinMoveContext);
}
