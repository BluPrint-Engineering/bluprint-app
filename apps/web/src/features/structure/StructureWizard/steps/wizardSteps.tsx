import type { StructureTower, Typology } from "@bluprint/shared";
import type { TowerConflict } from "../draft/assignmentRules";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import { hallRepeatLine, newFloorsLead, towerNowLine } from "../draft/towerNow";
import type { Edit } from "../draft/useWizardDraft";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { topFloorHasHall } from "../draft/wizardDraftStart";
import type { DraftErrors, DraftSection } from "../draft/wizardDraftValidation";
import {
	PREVIEW_HELP,
	PreviewPanel,
	type PreviewPanelProps,
} from "../preview/PreviewPanel";
import { CommonAreasStep } from "./commonAreas/CommonAreasStep";
import type { FloorAreaInput } from "./commonAreas/floorAreaInput";
import type { CatalogLoad } from "./DisciplineList";
import { DisciplinesStep } from "./DisciplinesStep";
import { TowersStep } from "./towers/TowersStep";
import { TypologiesStep } from "./typologies/TypologiesStep";

export interface StepContext {
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	onCommit: () => void;
	desktop: boolean;
	existing: readonly Typology[];
	disciplines: readonly DisciplineDefaults[];
	catalog: CatalogLoad;
	roomNames: readonly string[];
	unitsByRule: Readonly<Record<string, number>>;
	conflicts: TowerConflict[];
	previewShown: boolean;
	onShowPreview: () => void;
	tower: StructureTower | undefined;
	named: boolean;
	floorArea: FloorAreaInput | undefined;
	onFloorAreaChange: (value: FloorAreaInput | undefined) => void;
	panel: PreviewPanelProps;
}

export interface WizardStep {
	id: "towers" | "areas" | "types" | "disciplines" | "preview";
	sections: readonly DraftSection[];
	title: string;
	describe: (context: StepContext) => string | undefined;
	help: (context: StepContext) => string | undefined;
	render: (context: StepContext) => React.ReactNode;
}

const towers: WizardStep = {
	id: "towers",
	sections: ["towers"],
	title: "Torres e andares",
	describe: () => undefined,
	help: ({ tower, named }) =>
		tower
			? `Use andares que ela ainda não tem. ${newFloorsLead(tower, named)}`
			: "Uma torre nova começa igual à anterior, sem o Hall em cada andar. Com uma torre só, ela não aparece na navegação: a obra abre direto na fachada. Depois de criar, qualquer nome se troca na própria unidade.",
	render: ({
		draft,
		errors,
		edit,
		onCommit,
		desktop,
		existing,
		tower,
		named,
	}) => (
		<TowersStep
			draft={draft}
			errors={errors}
			edit={edit}
			onCommit={onCommit}
			desktop={desktop}
			existing={existing}
			{...(tower && {
				nowLine: towerNowLine(tower, named),
			})}
			{...(tower &&
				topFloorHasHall(tower) && {
					hallDescription: hallRepeatLine(tower, named),
				})}
		/>
	),
};

const areas: WizardStep = {
	id: "areas",
	sections: ["areas"],
	title: "Áreas comuns",
	describe: () => "Cada área comum usa 1 da reserva.",
	help: () => "O hall de entrada e o Hall em cada andar estão no passo 1.",
	render: ({ draft, errors, edit, floorArea, onFloorAreaChange, existing }) => (
		<CommonAreasStep
			draft={draft}
			errors={errors}
			edit={edit}
			floorArea={floorArea}
			onFloorAreaChange={onFloorAreaChange}
			existing={existing}
		/>
	),
};

const types: WizardStep = {
	id: "types",
	sections: ["types"],
	title: "Tipologias",
	help: () => undefined,
	describe: ({ draft }) =>
		draft.extend !== undefined
			? "A lista de cômodos de cada tipo, num catálogo para unidades e outro para áreas comuns. Uma tipologia de área comum só vale para área comum."
			: undefined,
	render: ({
		draft,
		errors,
		edit,
		desktop,
		existing,
		roomNames,
		unitsByRule,
		conflicts,
		previewShown,
		onShowPreview,
	}) => (
		<TypologiesStep
			draft={draft}
			errors={errors}
			edit={edit}
			desktop={desktop}
			existing={existing}
			roomNames={roomNames}
			unitsByRule={unitsByRule}
			conflicts={conflicts}
			previewShown={previewShown}
			onShowPreview={onShowPreview}
		/>
	),
};

const disciplines: WizardStep = {
	id: "disciplines",
	sections: ["disciplines"],
	title: "Disciplinas",
	help: ({ draft }) =>
		draft.extend !== undefined
			? undefined
			: "Geral vale em todo local e não entra na lista. Depois de criar, ligue ou desligue disciplinas em cada local ou em lote. A escolha de onde uma disciplina vale fica definida na criação. Cor e planta própria se ajustam na configuração.",
	describe: ({ draft }) =>
		draft.extend !== undefined
			? "Unidades e áreas comuns novas começam com as disciplinas que valem em todas as unidades e áreas comuns. Andares e torres começam só com Hidráulica e Elétrica. Geral não entra na lista."
			: "Andares e torres começam só com Hidráulica e Elétrica.",
	render: ({ draft, errors, edit, disciplines, catalog }) => (
		<DisciplinesStep
			draft={draft}
			errors={errors}
			edit={edit}
			disciplines={disciplines}
			catalog={catalog}
		/>
	),
};

const preview: WizardStep = {
	id: "preview",
	sections: [],
	title: "Prévia",
	describe: () => undefined,
	help: ({ panel }) => (panel.extending ? undefined : PREVIEW_HELP),
	render: ({ panel }) => <PreviewPanel layout="step" {...panel} />,
};

const MOUNT_STEPS: readonly WizardStep[] = [
	towers,
	areas,
	types,
	disciplines,
	preview,
];

const EXTEND_STEPS: readonly WizardStep[] = [
	{ ...towers, title: "Novos andares", sections: ["towers", "areas"] },
	types,
	disciplines,
	preview,
];

export const wizardSteps = (extending: boolean) =>
	extending ? EXTEND_STEPS : MOUNT_STEPS;

export const stepOfSection = (
	steps: readonly WizardStep[],
	section: DraftSection,
) => steps.findIndex((step) => step.sections.includes(section));
