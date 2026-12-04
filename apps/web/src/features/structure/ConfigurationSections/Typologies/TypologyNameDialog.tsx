import type { Typology, TypologyLocationType } from "@bluprint/shared";
import { DraftTypologyNameDialog } from "./DraftTypologyNameDialog";
import { ServerTypologyNameDialog } from "./ServerTypologyNameDialog";
import type { NameDialogTarget } from "./typologyNameTarget";

export type { NameDialogTarget };

type TypologyNameDialogProps =
	| {
			projectId: string;
			target: NameDialogTarget;
			typologies: Typology[];
			onClose: () => void;
			onCreated: (typology: Typology) => void;
			returnFocus: () => HTMLElement | null | undefined;
			draft?: undefined;
	  }
	| {
			draft: {
				locationType: TypologyLocationType;
				takenNames: readonly string[];
			};
			onClose: () => void;
			onCreate: (name: string) => void;
			returnFocus: () => HTMLElement | null | undefined;
	  };

export function TypologyNameDialog(props: TypologyNameDialogProps) {
	if (props.draft) {
		return (
			<DraftTypologyNameDialog
				locationType={props.draft.locationType}
				takenNames={props.draft.takenNames}
				onClose={props.onClose}
				onCreate={props.onCreate}
				returnFocus={props.returnFocus}
			/>
		);
	}
	return <ServerTypologyNameDialog {...props} />;
}
