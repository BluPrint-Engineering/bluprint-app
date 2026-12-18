import { FINISHING, WATERPROOFING } from "./socios-structures";

export interface SeedContractor {
	name: string;
	disciplines: string[];
	deactivated?: boolean;
}

const HYDRAULIC = "Hidráulica";
const ELECTRICAL = "Elétrica";

export const contractorPool = {
	aquaprumo: {
		name: "Aquaprumo Instalações Hidráulicas",
		disciplines: [HYDRAULIC],
	},
	tuboNorte: { name: "Tubo Norte Hidráulica", disciplines: [HYDRAULIC] },
	fioCerto: { name: "Fio Certo Elétrica", disciplines: [ELECTRICAL] },
	voltaco: { name: "Voltaço Instalações Elétricas", disciplines: [ELECTRICAL] },
	rejunta: { name: "Rejunta Bem Acabamentos", disciplines: [FINISHING] },
	calEPrumo: { name: "Cal e Prumo Pinturas", disciplines: [FINISHING] },
	esquadro: {
		name: "Esquadro Vidros e Esquadrias",
		disciplines: [FINISHING],
	},
	reboco: {
		name: "Reboco Ligeiro Ltda",
		disciplines: [FINISHING],
		deactivated: true,
	},
	selatudo: {
		name: "Selatudo Impermeabilizações",
		disciplines: [WATERPROOFING, HYDRAULIC],
	},
} satisfies Record<string, SeedContractor>;

export type ContractorKey = keyof typeof contractorPool;
