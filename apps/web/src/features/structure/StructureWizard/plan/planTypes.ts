import type {
	CreateDiscipline,
	NewLocation,
	NewTypology,
	StructureCounts,
} from "@bluprint/shared";
import type { ReserveParts } from "../../locations/reserveText";
import type { TowerConflict } from "../draft/assignmentRules";
import type { DisciplineLocation } from "../draft/disciplineAdjustments";

export interface PlanCommonArea {
	key: string;
	name: string;
	typologyKey: string | null;
}

export type PlanAreaKind = "floorHall" | "entranceHall" | "floorArea";

export interface PlanArea extends PlanCommonArea {
	kind: PlanAreaKind;
}

export interface PlanUnit {
	key: string;
	name: string;
	typology: string | null;
	typologyKey: string | null;
	conflict: boolean;
	rule: string | null;
	range: string;
}

export interface PlanFloor {
	key: string;
	label: string;
	added: boolean;
	units: PlanUnit[];
	areas: PlanArea[];
}

export type PlanTowerState = "valid" | "blank" | "invalid";

export interface PlanTower {
	key: string;
	address: string;
	name: string;
	floors: PlanFloor[];
	areas: PlanCommonArea[];
	state: PlanTowerState;
	units: number;
	numberedFloors: number;
	basements: number;
}

export interface PlanTypologyCount {
	key: string;
	name: string;
	units: number;
}

export interface Plan {
	disciplines: CreateDiscipline[];
	typologies: NewTypology[];
	locations: NewLocation[];
	counts: StructureCounts;
	towers: PlanTower[];
	projectAreas: PlanCommonArea[];
	disciplineLocations: DisciplineLocation[];
	typologyCounts: PlanTypologyCount[];
	untyped: number;
	conflicts: TowerConflict[];
	unitsByRule: Record<string, number>;
	complete: boolean;
	spend: ReserveParts;
}
