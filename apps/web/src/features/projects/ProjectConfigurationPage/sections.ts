import {
	Building,
	CircleCheck,
	HardHat,
	Layers,
	LayoutGrid,
} from "lucide-react";
import { CONTRACTORS_SECTION_ID } from "../../contractors";
import { STRUCTURE_SECTION_ID, TYPOLOGIES_SECTION_ID } from "../../structure";

export const SECTION_ID = {
	details: "dados-da-obra",
	status: "status-da-obra",
	structure: STRUCTURE_SECTION_ID,
	typologies: TYPOLOGIES_SECTION_ID,
	contractors: CONTRACTORS_SECTION_ID,
} as const;

export const SECTIONS = [
	{ id: SECTION_ID.details, label: "Dados da obra", Icon: Building },
	{ id: SECTION_ID.status, label: "Status da obra", Icon: CircleCheck },
	{ id: SECTION_ID.structure, label: "Estrutura", Icon: Layers },
	{ id: SECTION_ID.typologies, label: "Tipologias", Icon: LayoutGrid },
	{ id: SECTION_ID.contractors, label: "Empresas", Icon: HardHat },
] as const;
