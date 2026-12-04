import type { Typology } from "@bluprint/shared";
import { useRef } from "react";
import { TypologyNameDialog } from "./TypologyNameDialog";
import type { NameDialogTarget } from "./typologyNameTarget";
import type { useTypologyFocus } from "./useTypologyFocus";

export function NamingDialog({
	projectId,
	naming,
	typologies,
	focus,
	onClose,
	onCreated,
}: {
	projectId: string;
	naming: NameDialogTarget;
	typologies: Typology[];
	focus: ReturnType<typeof useTypologyFocus>;
	onClose: () => void;
	onCreated: (typologyId: string) => void;
}) {
	const createdNow = useRef(false);
	return (
		<TypologyNameDialog
			key={naming.mode === "rename" ? naming.typology.id : naming.locationType}
			projectId={projectId}
			target={naming}
			typologies={typologies}
			onClose={onClose}
			onCreated={(typology) => {
				createdNow.current = true;
				onCreated(typology.id);
			}}
			returnFocus={() => {
				if (createdNow.current) {
					createdNow.current = false;
					return focus.newRoomField.current;
				}
				return naming.mode === "rename"
					? focus.triggers.current.get(naming.typology.id)
					: focus.createButtons.current.get(naming.locationType);
			}}
		/>
	);
}
