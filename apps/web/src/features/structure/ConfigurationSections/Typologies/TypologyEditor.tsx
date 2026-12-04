import { MAX_ROOMS_PER_TYPOLOGY, type Typology } from "@bluprint/shared";
import { CircleAlert, RefreshCw } from "lucide-react";
import { type Ref, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { RoomList } from "../../components/RoomList";
import { RoomSuggestField } from "../../components/RoomSuggestField";
import { roomsTakenText } from "./typologyEditorDraft";
import {
	CHANGED_TEXT,
	changedTitleText,
	saveFailedText,
	unitsChangedText,
} from "./typologySaveText";
import { useTypologyEdit } from "./useTypologyEdit";

export function TypologyEditor({
	projectId,
	typology,
	fieldRef,
	onClose,
}: {
	projectId: string;
	typology: Typology;
	fieldRef: Ref<HTMLInputElement>;
	onClose: () => void;
}) {
	const edit = useTypologyEdit(projectId, typology, onClose);
	const [typed, setTyped] = useState("");
	const { rooms, saving } = edit;
	const stored = new Set(typology.rooms.map(({ id }) => id));

	return (
		<div className="grid gap-(--space-3) p-(--space-4)">
			<span className="text-base font-semibold [overflow-wrap:anywhere]">
				{typology.name}
			</span>
			<RoomList
				rooms={rooms.map((room) => ({
					...room,
					isNew: !stored.has(room.id),
				}))}
				disabled={saving}
				onRemove={(index) =>
					edit.setRooms((current) => current.filter((_, i) => i !== index))
				}
			/>
			<RoomSuggestField
				ariaLabel={`Novo cômodo da ${typology.name}`}
				value={typed}
				onValueChange={setTyped}
				onAdd={(name) => {
					edit.addRoom(name);
					setTyped("");
				}}
				used={edit.usedNames}
				present={rooms.map(({ name }) => name)}
				presentLabel="Já está nesta tipologia"
				duplicateMessage="Esse cômodo já está na tipologia."
				maxItems={MAX_ROOMS_PER_TYPOLOGY}
				maxMessage={`A tipologia pode ter até ${MAX_ROOMS_PER_TYPOLOGY} cômodos.`}
				disabled={saving}
				inputRef={fieldRef}
			/>
			<Alert>
				<AlertDescription>{unitsChangedText(typology)}</AlertDescription>
			</Alert>
			{edit.changed && !saving && (
				<Alert variant="destructive">
					<CircleAlert aria-hidden="true" />
					<AlertTitle>{changedTitleText(typology)}</AlertTitle>
					<AlertDescription>{CHANGED_TEXT}</AlertDescription>
					<div className="col-start-2 pt-(--space-2)">
						<Button type="button" variant="outline" onClick={edit.seeCurrent}>
							Ver a lista atual
						</Button>
					</div>
				</Alert>
			)}
			{edit.failure !== undefined && (
				<Alert variant="destructive">
					<CircleAlert aria-hidden="true" />
					<AlertTitle>Não foi possível salvar</AlertTitle>
					<AlertDescription>
						{edit.roomsTaken
							? roomsTakenText(edit.roomsTaken)
							: saveFailedText(typology)}
					</AlertDescription>
				</Alert>
			)}
			<div className="flex gap-(--space-2) max-md:*:flex-1">
				<Button type="button" disabled={saving} onClick={edit.save}>
					{saving ? (
						<Spinner aria-hidden />
					) : (
						edit.retry && <RefreshCw className="size-4.5" aria-hidden="true" />
					)}
					{saving ? "Salvando…" : edit.retry ? "Tentar de novo" : "Salvar"}
				</Button>
				<Button
					type="button"
					variant="outline"
					disabled={saving}
					onClick={edit.cancel}
				>
					Cancelar
				</Button>
			</div>
		</div>
	);
}
