import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { plural } from "../../../plural";
import { RoomList } from "../../../rooms/RoomList";
import type { CatalogTypology } from "../../draft/typologyCatalog";
import { FOCUS_CARD } from "../fieldStyles";
import { typologyCardId } from "./TypologyCard";

export function ExistingTypologyCard({
	typology,
	onCopy,
	copyDisabled,
}: {
	typology: CatalogTypology;
	onCopy: (opener: HTMLElement) => void;
	copyDisabled: boolean;
}) {
	return (
		<div
			id={typologyCardId(typology.key)}
			tabIndex={-1}
			className={cn(
				"grid content-start gap-(--space-3) rounded-lg bg-background p-(--space-4) shadow-(--ring-hairline)",
				FOCUS_CARD,
			)}
		>
			<div className="flex items-baseline justify-between gap-(--space-2)">
				<span className="font-semibold [overflow-wrap:anywhere]">
					{typology.name}
				</span>
				<span className="shrink-0 text-sm text-muted-foreground">
					{plural(typology.rooms.length, "cômodo", "cômodos")}
				</span>
			</div>
			<RoomList rooms={typology.rooms.map((name) => ({ id: name, name }))} />
			<p className="text-sm text-pretty text-muted-foreground">
				<TextLines>
					{"Já existe na obra.\nOs cômodos mudam na Configuração."}
				</TextLines>
			</p>
			<Button
				type="button"
				variant="outline"
				className="justify-self-start"
				aria-label={`Copiar ${typology.name}`}
				disabled={copyDisabled}
				onClick={(event) => onCopy(event.currentTarget)}
			>
				Copiar
			</Button>
		</div>
	);
}
