import type { ProjectSummary, Typology } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import {
	type Dispatch,
	type SetStateAction,
	useEffect,
	useRef,
	useState,
} from "react";
import { LockNote } from "@/components/LockNote";
import { SectionCard, SectionNote } from "@/components/SectionCard";
import { SectionFailure, SectionSkeleton } from "@/components/SectionLoad";
import { useSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import { typologiesQueryOptions } from "../../api/typologies";
import { TYPOLOGIES_SECTION_ID } from "../sectionIds";
import { CopyDialog } from "./CopyDialog";
import { copyTargetOf } from "./copyTarget";
import { NamingDialog } from "./NamingDialog";
import { TypologyGroup } from "./TypologyGroup";
import { TypologySearch } from "./TypologySearch";
import { createdDraft, updatedDraft } from "./typologyDrafts";
import { GROUPS } from "./typologyGroups";
import type { NameDialogTarget } from "./typologyNameTarget";
import { useDeleteTypology } from "./useDeleteTypology";
import { useExpanded } from "./useExpanded";
import { useTypologyCopy } from "./useTypologyCopy";
import { useTypologyFocus } from "./useTypologyFocus";

const LEAD = "Unidades e áreas comuns seguem a sua tipologia.";
const LEAD_HELP =
	"O que for mudado num local continua só nele.\nAs disciplinas ficam em cada local, não na tipologia.";
const EMPTY =
	"Nenhuma tipologia.\nElas nascem no assistente, junto com a estrutura, ou aqui.";
const LOCKED = "Só leitura.";
const SEARCH_FROM = 7;

function useRestoredUpdate(
	typologies: Typology[] | undefined,
	setEditingId: Dispatch<SetStateAction<string | undefined>>,
	setNaming: Dispatch<SetStateAction<NameDialogTarget | undefined>>,
) {
	const updated = useSessionDraft("update-typology", updatedDraft);
	const restoredUpdate = useRef(false);
	useEffect(() => {
		if (restoredUpdate.current || !updated || !typologies) return;
		const typology = typologies.find((item) => item.id === updated.typologyId);
		if (!typology) return;
		restoredUpdate.current = true;
		if (updated.rooms) setEditingId(typology.id);
		else setNaming({ mode: "rename", typology });
	}, [typologies, updated, setEditingId, setNaming]);
}

export function TypologiesSection({ project }: { project: ProjectSummary }) {
	const query = useQuery(typologiesQueryOptions(project.id));
	const deleteTypology = useDeleteTypology(project.id);
	const created = useSessionDraft("create-typology", createdDraft);
	const [editingId, setEditingId] = useState<string>();
	const [naming, setNaming] = useState<NameDialogTarget | undefined>(
		created
			? { mode: "create", locationType: created.locationType }
			: undefined,
	);
	const { expanded, toggle, expand } = useExpanded();
	const [search, setSearch] = useState("");
	const focus = useTypologyFocus(editingId);
	const copy = useTypologyCopy(project.id, (id) => {
		setSearch("");
		expand(id);
	});
	useRestoredUpdate(query.data?.typologies, setEditingId, setNaming);
	const editable = project.status === "active";

	const state = query.data ? undefined : firstLoadState(query);
	const typologies = query.data?.typologies ?? [];
	const searchable = typologies.length >= SEARCH_FROM;
	if (!searchable && search !== "") setSearch("");
	const searching = searchable && search.trim() !== "";
	const editing =
		editable && typologies.some(({ id }) => id === editingId)
			? editingId
			: undefined;

	return (
		<SectionCard
			id={TYPOLOGIES_SECTION_ID}
			title="Tipologias"
			help={typologies.length > 0 ? LEAD_HELP : undefined}
		>
			{state === "loading" && <SectionSkeleton label="Carregando tipologias" />}
			{(state === "failed" || state === "offline") && (
				<SectionFailure
					state={state}
					what="as tipologias"
					onRetry={() => query.refetch()}
				/>
			)}
			{query.data && (
				<>
					<SectionNote>{typologies.length > 0 ? LEAD : EMPTY}</SectionNote>
					{searchable && <TypologySearch value={search} onChange={setSearch} />}
					{GROUPS.map((group) => (
						<TypologyGroup
							key={group.locationType}
							projectId={project.id}
							group={group}
							typologies={typologies}
							editing={editing}
							editable={editable}
							search={search}
							searching={searching}
							expanded={expanded}
							focus={focus}
							actions={{
								toggle,
								editRooms: (typology) => setEditingId(typology.id),
								copy: (typology) => copy.setCopying(copyTargetOf(typology)),
								rename: (typology) => setNaming({ mode: "rename", typology }),
								remove: deleteTypology,
								create: (target) =>
									setNaming({
										mode: "create",
										locationType: target.locationType,
									}),
								closeEditor: (typology) => {
									focus.closedEditor.current = typology.id;
									setEditingId(undefined);
								},
							}}
						/>
					))}
					{!editable && <LockNote>{LOCKED}</LockNote>}
				</>
			)}
			{editable && (
				<CopyDialog copy={copy} typologies={typologies} focus={focus} />
			)}
			{naming && (
				<NamingDialog
					projectId={project.id}
					naming={naming}
					typologies={typologies}
					focus={focus}
					onClose={() => setNaming(undefined)}
					onCreated={setEditingId}
				/>
			)}
		</SectionCard>
	);
}
