import type {
	LocationDetail,
	StructureFloor,
	StructureTower,
} from "@bluprint/shared";
import { ListPlus, Plus, Upload } from "lucide-react";
import type { RefObject } from "react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { PlanUploadLink } from "@/features/plans";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { AddFloorsLink } from "../locations/AddFloorsLink";
import { LocationMenu } from "../locations/LocationMenu";
import type { Scope } from "../locations/naming";
import {
	floorChildCounts,
	NO_CHILDREN,
	towerChildCounts,
} from "../locations/removeText";
import type { Adding } from "../locations/useAdding";
import { DisciplineBatchMenuItem } from "./DisciplineBatchHost";

const PAGE_MENU_LABELS = {
	tower: "Ações da torre",
	floor: "Ações do andar",
	unit: "Ações da unidade",
	common_area: "Ações da área comum",
} as const;

function scopeOfParent(location: LocationDetail): Scope {
	const parent = location.ancestors.at(-1);
	if (location.type === "tower" || !parent) return "project";
	if (location.type === "common_area" && parent.type === "floor") {
		return "floor";
	}
	return "tower";
}

export function LocationPageMenu({
	projectId,
	location,
	tower,
	floor,
	towerName,
	adding,
	triggerRef,
	afterRemoval,
	showUpload,
}: {
	projectId: string;
	location: LocationDetail;
	tower: StructureTower | undefined;
	floor: StructureFloor | undefined;
	towerName: string | undefined;
	adding: Adding;
	triggerRef: RefObject<HTMLButtonElement | null>;
	afterRemoval: () => void;
	showUpload: boolean;
}) {
	const desktop = useIsDesktop();
	return (
		<LocationMenu
			projectId={projectId}
			variant="outline"
			label={PAGE_MENU_LABELS[location.type]}
			triggerRef={triggerRef}
			{...(location.type !== "common_area" && {
				duplicate: { type: location.type, id: location.id },
			})}
			movable={location.type === "floor" || location.type === "unit"}
			removal={{
				counts: tower
					? towerChildCounts(tower)
					: floor
						? floorChildCounts(floor)
						: NO_CHILDREN,
				afterRemoval,
			}}
			onCloseAutoFocus={(event) => {
				if (!adding.is("tower-area")) return;
				event.preventDefault();
				adding.field.current?.focus();
			}}
			target={{
				id: location.id,
				type: location.type,
				name: location.name,
				scope: scopeOfParent(location),
				towerName,
			}}
		>
			{showUpload && !desktop && (
				<DropdownMenuItem asChild>
					<PlanUploadLink projectId={projectId} locationId={location.id}>
						<Upload aria-hidden="true" />
						Subir planta
					</PlanUploadLink>
				</DropdownMenuItem>
			)}
			{tower && (
				<>
					<DropdownMenuItem asChild>
						<AddFloorsLink projectId={projectId} towerId={tower.id}>
							<ListPlus className="size-4.5" aria-hidden="true" />
							Adicionar andares
						</AddFloorsLink>
					</DropdownMenuItem>
					<DropdownMenuItem onSelect={() => adding.open("tower-area", "menu")}>
						<Plus className="size-4.5" aria-hidden="true" />
						Adicionar área comum
					</DropdownMenuItem>
				</>
			)}
			{(tower || floor) && <DisciplineBatchMenuItem trigger={triggerRef} />}
		</LocationMenu>
	);
}
