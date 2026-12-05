import type { Typology } from "@bluprint/shared";
import { CopyTypologyDialog } from "../../typologies/CopyTypologyDialog";
import type { useTypologyCopy } from "./useTypologyCopy";
import type { useTypologyFocus } from "./useTypologyFocus";

export function CopyDialog({
	copy: { copying, closeCopy, confirmCopy, copiedId },
	typologies,
	focus,
}: {
	copy: ReturnType<typeof useTypologyCopy>;
	typologies: Typology[];
	focus: ReturnType<typeof useTypologyFocus>;
}) {
	if (!copying) return null;
	return (
		<CopyTypologyDialog
			key={copying.id}
			name={copying.original.name}
			rooms={copying.rooms}
			takenNames={typologies
				.filter(({ id }) => id !== copying.id)
				.map(({ name }) => name)}
			{...(copying.name !== undefined && { initialName: copying.name })}
			onConfirm={(name) => confirmCopy(copying, name)}
			onClose={closeCopy}
			returnFocus={() => {
				if (copiedId.current !== undefined) {
					const row = focus.rows.current.get(copiedId.current);
					copiedId.current = undefined;
					return row;
				}
				return focus.triggers.current.get(copying.original.id);
			}}
		/>
	);
}
