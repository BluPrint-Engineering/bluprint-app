import { z } from "zod";
import { pinCoordinates } from "./create-pin.js";

export const movePinSchema = z.object({
	planId: z.uuid().toLowerCase().meta({
		description:
			"The destination plan at the pin's location: the General plan, or a plan of the pin's discipline, current or a previous revision.",
	}),
	...pinCoordinates,
});

export type MovePin = z.infer<typeof movePinSchema>;
