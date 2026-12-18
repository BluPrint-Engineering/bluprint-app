import { FINISHING, WATERPROOFING } from "./socios-structures";

export const defectPhotos = [
	"trinca",
	"infiltracao",
	"tomada",
	"rejunte",
	"piso",
	"registro",
	"porta",
	"pintura",
] as const;
export type DefectPhoto = (typeof defectPhotos)[number];

// A pin with several photos shows crops of its defect's photo, so every image matches the pin.
export const PHOTO_VARIANTS = 3;
export type PhotoKey = DefectPhoto | `${DefectPhoto}-${2 | 3}`;

export interface PinTemplate {
	title: string;
	description: string;
	discipline: string;
	rooms: string[];
	photo?: DefectPhoto;
}

const HYDRAULIC = "Hidráulica";
const ELECTRICAL = "Elétrica";

export const pinTemplates: PinTemplate[] = [
	{
		title: "Rejunte faltando no box",
		description:
			"O rejunte não chegou até o canto do box e a cerâmica ficou exposta.",
		discipline: FINISHING,
		rooms: ["Banheiro", "Banheiro social"],
		photo: "rejunte",
	},
	{
		title: "Tomada sem espelho",
		description: "A caixa de embutir está aberta e os fios ficaram à mostra.",
		discipline: ELECTRICAL,
		rooms: [
			"Sala",
			"Dormitório 1",
			"Dormitório",
			"Cozinha",
			"Sala e quarto",
			"Suíte",
			"Casa de máquinas",
		],
		photo: "tomada",
	},
	{
		title: "Infiltração no teto",
		description: "Mancha de umidade no forro, com a tinta começando a estufar.",
		discipline: HYDRAULIC,
		rooms: ["Banheiro", "Banheiro social", "Sala", "Cozinha", "Suíte"],
		photo: "infiltracao",
	},
	{
		title: "Piso com peça trincada",
		description: "Uma peça do piso está rachada ao meio e precisa ser trocada.",
		discipline: FINISHING,
		rooms: [
			"Sala",
			"Cozinha",
			"Sala e quarto",
			"Salão",
			"Garagem",
			"Circulação",
			"Área da piscina",
			"Deck",
		],
		photo: "piso",
	},
	{
		title: "Registro pingando",
		description: "O registro de gaveta pinga mesmo fechado.",
		discipline: HYDRAULIC,
		rooms: [
			"Área de serviço",
			"Cozinha",
			"Banheiro",
			"Banheiro social",
			"Lavabo",
			"Casa de máquinas",
		],
		photo: "registro",
	},
	{
		title: "Porta da sacada desalinhada",
		description: "A porta raspa no batente e não fecha por completo.",
		discipline: FINISHING,
		rooms: ["Sacada"],
		photo: "porta",
	},
	{
		title: "Pintura descascando",
		description: "A tinta está soltando em placas perto do rodapé.",
		discipline: FINISHING,
		rooms: [
			"Dormitório 1",
			"Dormitório 2",
			"Dormitório",
			"Sala",
			"Suíte",
			"Sala e quarto",
			"Escada",
		],
		photo: "pintura",
	},
	{
		title: "Interruptor invertido",
		description: "O interruptor da esquerda acende a luz da direita.",
		discipline: ELECTRICAL,
		rooms: ["Sala", "Dormitório 2", "Cozinha", "Dormitório", "Circulação"],
	},
	{
		title: "Trinca na parede",
		description: "Trinca diagonal saindo do canto da janela.",
		discipline: FINISHING,
		rooms: ["Sala", "Dormitório 1", "Sala e quarto", "Escada", "Dormitório"],
		photo: "trinca",
	},
	{
		title: "Infiltração na borda da piscina",
		description: "Água aparecendo por baixo do revestimento da borda.",
		discipline: WATERPROOFING,
		rooms: ["Área da piscina", "Deck"],
	},
	{
		title: "Manta com bolha no deck",
		description: "A manta asfáltica formou uma bolha de uns 30 cm.",
		discipline: WATERPROOFING,
		rooms: ["Deck", "Área da piscina"],
	},
];

export const commentTexts = [
	"Fotografei o ponto de perto, segue nas imagens.",
	"Já chamei a empresa responsável para dar uma olhada.",
	"Combinado com o encarregado: vai ser refeito na próxima semana.",
	"Conferi no local e continua igual.",
	"A empresa passou hoje e corrigiu.",
	"Pode fechar, ficou bom.",
	"Preciso de uma segunda opinião antes de liberar o material.",
	"Medi aqui, o desalinhamento é de uns 3 mm.",
	"Aguardando o material chegar na obra.",
	"Vou acompanhar a correção amanhã cedo.",
	"Refeito. Conferir de novo, por favor.",
	"Isso aparece em outros apartamentos do andar também.",
];
