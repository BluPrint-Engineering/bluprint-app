import type { PinEvent, PinEventType } from "@bluprint/shared";
import {
	Building2,
	Camera,
	Check,
	Layers,
	type LucideIcon,
	Pencil,
	Undo2,
} from "lucide-react";

export const REMOVED_ACCOUNT = "Conta removida";

const ACTIONS = {
	completed: { label: "Concluiu", icon: Check },
	reopened: { label: "Reabriu", icon: Undo2 },
	edited: { label: "Editou", icon: Pencil },
	moved: { label: "Moveu", icon: Layers },
	contractor_changed: { label: "Trocou a empresa", icon: Building2 },
	photos_changed: { label: "Alterou as fotos", icon: Camera },
} as const satisfies Record<
	Exclude<PinEventType, "comment">,
	{ label: string; icon: LucideIcon }
>;

export function authorOf(name: string | null): string {
	return name ?? REMOVED_ACCOUNT;
}

export function actionOf(type: Exclude<PinEvent["type"], "comment">): {
	label: string;
	icon: LucideIcon;
} {
	return ACTIONS[type];
}
