import {
	MAX_ROOMS_PER_TYPOLOGY,
	type Typology,
	type TypologyLocationType,
} from "@bluprint/shared";
import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { TypologyNameDialog } from "../../ConfigurationSections/Typologies/TypologyNameDialog";
import { plural } from "../../plural";
import { RoomList } from "../../rooms/RoomList";
import { RoomSuggestField } from "../../rooms/RoomSuggestField";
import { CopyTypologyDialog } from "../../typologies/CopyTypologyDialog";
import {
	type CatalogTypology,
	catalogOf,
	ofKind,
	takenTypologyNames,
	usedRoomNames,
} from "../draft/typologyCatalog";
import {
	typologyLimitReached,
	withCopiedTypology,
	withNewTypology,
	withoutTypology,
} from "../draft/wizardDraftEdits";
import type { TypologyDraft, WizardDraft } from "../draft/wizardDraftFormat";
import { withNewRule } from "../draft/wizardDraftRules";
import {
	type DraftErrors,
	typologyFieldId,
} from "../draft/wizardDraftValidation";
import { buildPlan } from "../plan/buildPlan";
import { conflictText } from "./conflictText";
import { RuleCard } from "./RuleCard";
import { FOCUS_BLOCK, FOCUS_CARD } from "./useGoToField";

type Edit = (
	update: (draft: WizardDraft) => WizardDraft,
	touched?: string,
) => void;

const GROUPS = [
	{ locationType: "unit", title: "Unidades", create: "Nova tipologia" },
	{
		locationType: "common_area",
		title: "Áreas comuns",
		description:
			"Escolhidas no Hall em cada andar, no hall de entrada e em cada área comum.",
		create: "Nova tipologia de área comum",
	},
] as const satisfies readonly {
	locationType: TypologyLocationType;
	title: string;
	description?: string;
	create: string;
}[];

export const typologyCardId = (key: string) => `${key}-card`;
export const RULES_ID = "assignment-rules";

function ExistingTypologyCard({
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
				Já existe na obra. Os cômodos mudam na Configuração.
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

function TypologyCard({
	typology,
	errors,
	edit,
	used,
	onCopy,
	copyDisabled,
}: {
	typology: TypologyDraft;
	errors: DraftErrors;
	edit: Edit;
	used: readonly string[];
	onCopy: (opener: HTMLElement) => void;
	copyDisabled: boolean;
}) {
	const id = typologyFieldId(typology.key);
	const error = errors[id];
	const [typed, setTyped] = useState("");
	const change = (update: (current: TypologyDraft) => TypologyDraft) =>
		edit((draft) => ({
			...draft,
			typologies: draft.typologies.map((other) =>
				other.key === typology.key ? update(other) : other,
			),
		}));
	const label = typology.name.trim() || "tipologia";

	return (
		<div
			id={typologyCardId(typology.key)}
			tabIndex={-1}
			className={cn(
				"grid content-start gap-(--space-3) rounded-lg bg-background p-(--space-4) shadow-(--ring-hairline)",
				FOCUS_CARD,
			)}
		>
			<div className="flex items-end gap-(--space-2)">
				<Field data-invalid={error !== undefined} className="min-w-0 flex-1">
					<FieldLabel htmlFor={id}>Nome da tipologia</FieldLabel>
					<Input
						id={id}
						autoComplete="off"
						maxLength={60}
						aria-invalid={error !== undefined}
						aria-describedby={error ? `${id}-error` : undefined}
						value={typology.name}
						onChange={(event) => {
							const name = event.target.value;
							edit(
								(draft) => ({
									...draft,
									typologies: draft.typologies.map((other) =>
										other.key === typology.key ? { ...other, name } : other,
									),
								}),
								id,
							);
						}}
					/>
					{error && <FieldError id={`${id}-error`}>{error}</FieldError>}
				</Field>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label={`Tirar ${label}`}
					onClick={() => edit((draft) => withoutTypology(draft, typology.key))}
				>
					<X className="size-5" aria-hidden="true" />
				</Button>
			</div>
			<span className="text-sm text-muted-foreground">
				{plural(typology.rooms.length, "cômodo", "cômodos")}
			</span>
			<RoomList
				rooms={typology.rooms.map((name) => ({ id: name, name }))}
				onRemove={(index) =>
					change((current) => ({
						...current,
						rooms: current.rooms.filter((_, at) => at !== index),
					}))
				}
			/>
			<RoomSuggestField
				label="Novo cômodo"
				value={typed}
				onValueChange={setTyped}
				onAdd={(name) => {
					change((current) => ({
						...current,
						rooms: [...current.rooms, name],
					}));
					setTyped("");
				}}
				used={used}
				present={typology.rooms}
				presentLabel="Já está nesta tipologia"
				duplicateMessage="Esse cômodo já está na tipologia."
				maxItems={MAX_ROOMS_PER_TYPOLOGY}
				maxMessage={`Uma tipologia tem até ${MAX_ROOMS_PER_TYPOLOGY} cômodos.`}
			/>
			<Button
				type="button"
				variant="outline"
				className="justify-self-start"
				aria-label={`Copiar ${label}`}
				disabled={copyDisabled}
				onClick={(event) => onCopy(event.currentTarget)}
			>
				Copiar
			</Button>
		</div>
	);
}

export function TypologiesStep({
	draft,
	errors,
	edit,
	desktop,
	existing,
	roomNames,
	unitsByRule,
}: {
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	desktop: boolean;
	existing: readonly Typology[];
	roomNames: readonly string[];
	unitsByRule: Readonly<Record<string, number>>;
}) {
	const catalog = catalogOf(draft, existing);
	const unitTypes = ofKind(catalog, "unit");
	const plan = buildPlan(draft, (key) => key);
	const conflicts = conflictText({
		conflicts: plan.conflicts,
		rules: draft.rules,
		typologyNames: Object.fromEntries(
			catalog.map((item) => [item.key, item.name]),
		),
		towerNames: Object.fromEntries(
			plan.towers.map((tower) => [tower.key, tower.name]),
		),
		numbering: draft.numbering,
		sayTower: !draft.extend && draft.towers.length > 1,
	});
	const taken = takenTypologyNames(draft, existing);
	const used = usedRoomNames(roomNames, draft.typologies);
	const atLimit = typologyLimitReached(draft);
	const [naming, setNaming] = useState<{
		locationType: TypologyLocationType;
		returnFocus: () => HTMLElement | null;
	}>();
	const [copying, setCopying] = useState<CatalogTypology>();
	const copyOpener = useRef<HTMLElement | null>(null);
	const copiedKey = useRef<string | undefined>(undefined);
	const [focusKey, setFocusKey] = useState<string>();

	useEffect(() => {
		if (focusKey === undefined) return;
		const card = document.getElementById(typologyCardId(focusKey));
		card?.focus();
		if (card) setFocusKey(undefined);
	}, [focusKey]);

	function openCopy(typology: CatalogTypology, opener: HTMLElement) {
		copyOpener.current = opener;
		setCopying({ ...typology, rooms: [...typology.rooms] });
	}

	return (
		<div className="grid gap-(--space-5)">
			{GROUPS.map((group) => {
				const items = ofKind(catalog, group.locationType);
				return (
					<section
						key={group.locationType}
						aria-labelledby={`typologies-${group.locationType}`}
						className="grid gap-(--space-3)"
					>
						<div className="grid gap-(--space-1)">
							<div className="flex items-baseline justify-between gap-(--space-2)">
								<h3
									id={`typologies-${group.locationType}`}
									className="font-medium"
								>
									{group.title}
								</h3>
								<span className="text-sm text-muted-foreground">
									{plural(items.length, "tipologia", "tipologias")}
								</span>
							</div>
							{"description" in group && group.description && (
								<p className="text-sm text-pretty text-muted-foreground">
									{group.description}
								</p>
							)}
						</div>
						<div
							className={cn(
								"grid gap-(--space-3)",
								desktop && "grid-cols-[repeat(auto-fit,minmax(240px,1fr))]",
							)}
						>
							{items.map((typology) => {
								if (typology.existing) {
									return (
										<ExistingTypologyCard
											key={typology.key}
											typology={typology}
											copyDisabled={atLimit}
											onCopy={(opener) => openCopy(typology, opener)}
										/>
									);
								}
								const drafted = draft.typologies.find(
									(item) => item.key === typology.key,
								);
								if (!drafted) return null;
								return (
									<TypologyCard
										key={typology.key}
										typology={drafted}
										errors={errors}
										edit={edit}
										used={used}
										copyDisabled={atLimit}
										onCopy={(opener) => openCopy(typology, opener)}
									/>
								);
							})}
						</div>
						<Button
							type="button"
							variant="outline"
							className="justify-self-start"
							disabled={atLimit}
							onClick={(event) => {
								const button = event.currentTarget;
								setNaming({
									locationType: group.locationType,
									returnFocus: () => button,
								});
							}}
						>
							<Plus className="size-5" aria-hidden="true" />
							{group.create}
						</Button>
					</section>
				);
			})}
			<div
				id={RULES_ID}
				tabIndex={-1}
				className={cn("grid gap-(--space-3)", FOCUS_BLOCK)}
			>
				<div className="grid gap-(--space-1)">
					<span className="font-medium">Onde se aplica</span>
					<p className="text-sm text-pretty text-muted-foreground">
						Cada regra dá uma tipologia às unidades dos finais e andares
						escolhidos. Final que a torre não tem fica de fora, sem erro.
					</p>
				</div>
				{conflicts && (
					<Alert variant="destructive" role="status">
						<AlertTitle>{conflicts.title}</AlertTitle>
						<AlertDescription>
							{conflicts.lines.map((line) => (
								<p key={line}>{line}</p>
							))}
							<p>{conflicts.closing}</p>
						</AlertDescription>
					</Alert>
				)}
				<div
					className={cn(
						"grid gap-(--space-3)",
						desktop && "grid-cols-[repeat(auto-fit,minmax(280px,1fr))]",
					)}
				>
					{draft.rules.map((rule, index) => (
						<RuleCard
							key={rule.key}
							rule={rule}
							number={index + 1}
							draft={draft}
							unitTypes={unitTypes}
							units={unitsByRule[rule.key] ?? 0}
							conflicts={conflicts?.cards[rule.key] ?? []}
							edit={edit}
						/>
					))}
				</div>
				<Button
					type="button"
					variant="ghost"
					className="justify-self-start text-primary"
					disabled={unitTypes.length === 0}
					onClick={() => {
						const first = unitTypes[0];
						if (first) edit((current) => withNewRule(current, first.key));
					}}
				>
					<Plus className="size-5" aria-hidden="true" />
					Regra
				</Button>
				<span className="text-sm text-pretty text-muted-foreground">
					Unidade sem regra fica sem tipologia, e os cômodos dela se cadastram
					nela.
				</span>
			</div>
			{naming && (
				<TypologyNameDialog
					draft={{
						locationType: naming.locationType,
						takenNames: taken,
					}}
					onClose={() => setNaming(undefined)}
					onCreate={(name) =>
						edit((current) =>
							withNewTypology(current, name, naming.locationType),
						)
					}
					returnFocus={naming.returnFocus}
				/>
			)}
			{copying && (
				<CopyTypologyDialog
					key={`${copying.key}:${copying.rooms.join("\0")}`}
					name={copying.name}
					rooms={copying.rooms.map((name) => ({ id: name, name }))}
					takenNames={taken}
					onConfirm={(name) => {
						const source = copying;
						edit((current) => {
							const next = withCopiedTypology(current, source, name);
							const key = next.typologies.at(-1)?.key;
							copiedKey.current = key;
							if (key) setFocusKey(key);
							return next;
						});
						setCopying(undefined);
						return Promise.resolve();
					}}
					onClose={() => setCopying(undefined)}
					returnFocus={() => {
						const key = copiedKey.current;
						copiedKey.current = undefined;
						if (key) return document.getElementById(typologyCardId(key));
						return copyOpener.current;
					}}
				/>
			)}
		</div>
	);
}
