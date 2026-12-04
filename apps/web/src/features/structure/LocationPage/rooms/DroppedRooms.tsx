import type { DroppedRoom } from "@bluprint/shared";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoomList } from "./RoomList";
import { RoomRow } from "./RoomRow";

export function DroppedRooms({
	label,
	typologyName,
	droppedRooms,
	editable,
	pending,
	onGiveBack,
}: {
	label: string;
	typologyName: string;
	droppedRooms: DroppedRoom[];
	editable: boolean;
	pending: boolean;
	onGiveBack: (dropped: DroppedRoom) => void;
}) {
	return (
		<div className="grid gap-(--space-2)">
			<h3 className="text-sm font-semibold text-muted-foreground">{label}</h3>
			<RoomList label={label}>
				{droppedRooms.map((dropped) => (
					<RoomRow
						key={dropped.typologyRoomId}
						name={dropped.name}
						meta={`Da tipologia ${typologyName}`}
						action={
							editable && (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									aria-label={`Devolver o cômodo ${dropped.name}`}
									disabled={pending}
									onClick={() => onGiveBack(dropped)}
								>
									<Undo2 aria-hidden="true" />
									Devolver
								</Button>
							)
						}
					/>
				))}
			</RoomList>
		</div>
	);
}
