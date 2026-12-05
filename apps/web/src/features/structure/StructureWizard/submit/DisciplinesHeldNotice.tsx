import {
	SectionFailure,
	SectionSkeleton,
} from "../../ConfigurationSections/SectionLoad";
import type { CatalogLoad } from "../steps/DisciplineList";

export function DisciplinesHeldNotice({
	state,
	onRetry,
}: {
	state: CatalogLoad["state"];
	onRetry: () => void;
}) {
	if (state === "loading")
		return <SectionSkeleton label="Carregando disciplinas" />;
	if (state === undefined) return null;
	return (
		<SectionFailure state={state} what="as disciplinas" onRetry={onRetry} />
	);
}
