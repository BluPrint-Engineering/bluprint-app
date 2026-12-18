import { MAX_LOCATIONS_PER_REQUEST } from "@bluprint/shared";
import { Check, CircleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
	missingReserveText,
	missingReserveTitle,
} from "../../locations/reserveText";
import { plural } from "../../plural";
import type { PlanState } from "../preview/usePlanPreview";
import { firstRuleInConflict } from "../steps/rules/conflictText";
import { ruleCardId } from "../steps/rules/RuleCard";
import type { GoToField } from "../steps/useGoToField";

const BLOCKER_ID = "wizard-blocker";
const LINK_BUTTON =
	"relative underline underline-offset-3 after:absolute after:-inset-y-3 after:inset-x-0 hover:text-foreground";

export function BlockerAlert({
	plan,
	admin,
	reservationButton,
	rules,
	goToField,
	onChangeReservation,
}: {
	plan: PlanState;
	admin: boolean;
	reservationButton: React.RefObject<HTMLButtonElement | null>;
	rules: readonly { key: string }[];
	goToField: GoToField;
	onChangeReservation: () => void;
}) {
	const { blocked, conflicting, over, remaining, used, mode, preview } = plan;
	if (!blocked) return null;

	function showRules() {
		const first = firstRuleInConflict(rules, preview.conflicts);
		goToField("types", first && ruleCardId(first));
	}

	return (
		<Alert variant="destructive" id={BLOCKER_ID}>
			{conflicting ? (
				<>
					<CircleAlert aria-hidden="true" />
					<AlertTitle>Regras em conflito</AlertTitle>
					<AlertDescription>
						<button type="button" className={LINK_BUTTON} onClick={showRules}>
							Ver regras
						</button>
					</AlertDescription>
				</>
			) : over && remaining !== undefined ? (
				<>
					<CircleAlert aria-hidden="true" />
					<AlertTitle>
						{missingReserveTitle(used - Math.max(remaining, 0))}
					</AlertTitle>
					<AlertDescription>
						{admin ? (
							<>
								{missingReserveText(used, remaining, mode)}{" "}
								<button
									ref={reservationButton}
									type="button"
									className={LINK_BUTTON}
									onClick={onChangeReservation}
								>
									Alterar reserva
								</button>
							</>
						) : (
							`${missingReserveText(used, remaining, mode)}\nPeça mais ao admin da construtora.`
						)}
					</AlertDescription>
				</>
			) : (
				<AlertDescription>
					{`Esta estrutura tem ${preview.locations.length.toLocaleString("pt-BR")} locais e o limite é ${MAX_LOCATIONS_PER_REQUEST.toLocaleString("pt-BR")} por vez.\nReduza andares, unidades ou áreas comuns.`}
				</AlertDescription>
			)}
		</Alert>
	);
}

export function CreateButton({
	plan,
	extending,
	locked,
	pending,
	buttonRef,
	onClick,
}: {
	plan: PlanState;
	extending: boolean;
	locked: boolean;
	pending: boolean;
	buttonRef: React.RefObject<HTMLButtonElement | null>;
	onClick: () => void;
}) {
	const { blocked, preview } = plan;
	const wasBlocked = useRef(blocked);
	useEffect(() => {
		const unblocked = wasBlocked.current && !blocked;
		wasBlocked.current = blocked;
		if (unblocked && document.activeElement === document.body) {
			buttonRef.current?.focus();
		}
	}, [blocked, buttonRef]);

	const label = extending
		? preview.counts.floors > 0
			? `Adicionar ${plural(preview.counts.floors, "andar", "andares")}`
			: "Adicionar andares"
		: "Criar estrutura";
	const pendingLabel = extending
		? "Adicionando andares…"
		: "Criando estrutura…";

	return (
		<Button
			ref={buttonRef}
			data-tour="create"
			type="button"
			size="lg"
			className="w-full"
			disabled={locked || blocked}
			aria-describedby={blocked ? BLOCKER_ID : undefined}
			onClick={onClick}
		>
			{pending ? (
				<Spinner aria-hidden />
			) : (
				<Check className="size-5" aria-hidden="true" />
			)}
			{pending ? pendingLabel : label}
		</Button>
	);
}
