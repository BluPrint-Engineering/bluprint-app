import { useRouter } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useState } from "react";
import { BackLink } from "@/components/PageBand";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { RoomList } from "../../rooms/RoomList";
import { COMMON_AREAS_ID } from "../steps/commonAreas/CommonAreasStep";
import { DISCIPLINES_ID } from "../steps/DisciplinesStep";
import { RULES_ID } from "../steps/rules/AssignmentRules";
import { ruleCardId } from "../steps/rules/RuleCard";
import { rangeCardId } from "../steps/towers/RangeCard";
import { towerCardId } from "../steps/towers/TowerCard";
import { typologyCardId } from "../steps/typologies/TypologyCard";
import type { GoToField } from "../steps/useGoToField";
import { stepOfSection, wizardSteps } from "../steps/wizardSteps";
import type { LocationCheck } from "./locationCheck";
import {
	CHECK_ATTRIBUTE,
	CHECK_TITLE_ATTRIBUTE,
	type OpenCheck,
} from "./useLocationCheck";

export interface CheckPanelProps {
	check: OpenCheck;
	onClose: () => void;
	goToField: GoToField;
	extending: boolean;
}

const PANEL_MARK = { [CHECK_ATTRIBUTE]: "" };
const TITLE_MARK = { [CHECK_TITLE_ATTRIBUTE]: "" };

type Link = NonNullable<LocationCheck["path"]["link"]>;
type Target = Link["target"];

function targetId(target: Target): string {
	switch (target.kind) {
		case "range":
			return rangeCardId(target.range);
		case "tower":
			return towerCardId(target.tower);
		case "rule":
			return ruleCardId(target.rule);
		case "rules":
			return RULES_ID;
		case "typology":
			return typologyCardId(target.typology);
		case "step":
			return target.section === "areas" ? COMMON_AREAS_ID : DISCIPLINES_ID;
	}
}

function useFollow({
	onClose,
	goToField,
}: Pick<CheckPanelProps, "onClose" | "goToField">) {
	const router = useRouter();
	return (target: Target) => {
		if (router.state.location.search.check === undefined) return;
		const closed = new Promise<void>((resolve) => {
			const stop = router.subscribe("onRendered", () => {
				if (router.state.location.search.check !== undefined) return;
				stop();
				resolve();
			});
		});
		onClose();
		void closed.then(() =>
			goToField(target.section, targetId(target), { highlight: true }),
		);
	};
}

function Row({
	label,
	link,
	children,
}: {
	label: string;
	link?: React.ReactNode;
	children: React.ReactNode;
}) {
	return (
		<div className="grid gap-(--space-1) border-t border-border py-(--space-3) first:border-t-0 first:pt-0">
			<dt className="text-sm text-muted-foreground">{label}</dt>
			<dd className="text-base text-pretty [overflow-wrap:anywhere]">
				{children}
			</dd>
			{link}
		</div>
	);
}

function CheckContent({
	check,
	onClose,
	goToField,
	extending,
	dialog,
}: CheckPanelProps & { dialog: boolean }) {
	const Title = dialog ? DialogTitle : "h2";
	const Subtitle = dialog ? DialogDescription : "p";
	const { rooms } = check;
	const follow = useFollow({ onClose, goToField });
	const linkOf = (link: Link | undefined) => {
		if (!link) return undefined;
		const step = dialog
			? ` · passo ${stepOfSection(wizardSteps(extending), link.target.section) + 1}`
			: "";
		return (
			<dd>
				<Button
					type="button"
					variant="link"
					className="h-auto min-h-(--tap-min) justify-start px-0 text-left whitespace-normal"
					onClick={() => follow(link.target)}
				>
					{link.text}
					{step}
				</Button>
			</dd>
		);
	};
	return (
		<>
			<div
				className={cn(
					"flex min-h-14 items-center justify-between gap-(--space-2) border-b border-border",
					dialog
						? "sticky top-0 z-10 bg-background px-(--page-pad)"
						: "px-(--space-5)",
				)}
			>
				<BackLink
					from="/projects/$projectId/structure/new"
					to="."
					search={({ check: _, ...rest }) => rest}
					onClick={(event) => {
						event.preventDefault();
						onClose();
					}}
				>
					Prévia
				</BackLink>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label="Fechar a conferência"
					onClick={onClose}
					className="-mr-(--space-2) text-muted-foreground"
				>
					<X className="size-5" aria-hidden="true" />
				</Button>
			</div>
			<div
				className={cn(
					"grid content-start gap-(--space-4)",
					dialog ? "px-(--page-pad) py-(--space-5)" : "p-(--space-5)",
				)}
			>
				<div className="grid gap-(--space-1)">
					<Title
						{...TITLE_MARK}
						tabIndex={-1}
						className={cn(
							"font-semibold tracking-tight text-foreground outline-none [overflow-wrap:anywhere]",
							dialog ? "text-2xl" : "text-xl",
							check.unit && "font-mono",
						)}
					>
						{check.title}
					</Title>
					<Subtitle className="text-sm text-muted-foreground">
						{check.subtitle}
					</Subtitle>
				</div>
				<dl className="grid">
					<Row label="Caminho" link={linkOf(check.path.link)}>
						{check.path.value}
					</Row>
					<Row label="Tipologia" link={linkOf(check.typology.link)}>
						{check.typology.value}
					</Row>
					<Row label="Cômodos" link={linkOf(rooms.link)}>
						{typeof rooms.value === "string" ? (
							rooms.value
						) : (
							<RoomList
								rooms={rooms.value.map((name, at) => ({
									id: `${at}:${name}`,
									name,
								}))}
							/>
						)}
					</Row>
					<Row label="Disciplinas" link={linkOf(check.disciplines.link)}>
						<TextLines>{check.disciplines.value}</TextLines>
					</Row>
					<Row label="Reserva">
						<TextLines>{check.reservation.value}</TextLines>
					</Row>
				</dl>
			</div>
		</>
	);
}

export function CheckAside(props: CheckPanelProps) {
	return (
		<div
			{...PANEL_MARK}
			className="absolute inset-0 overflow-y-auto rounded-xl bg-card shadow-(--ring-hairline)"
		>
			<CheckContent {...props} dialog={false} />
		</div>
	);
}

export function CheckDialog({
	check,
	...props
}: Omit<CheckPanelProps, "check"> & { check: OpenCheck | undefined }) {
	const [shown, setShown] = useState(check);
	if (check !== undefined && check !== shown) setShown(check);
	return (
		<Dialog
			open={check !== undefined}
			onOpenChange={(open) => {
				if (!open) props.onClose();
			}}
		>
			{shown && (
				<DialogContent
					{...PANEL_MARK}
					onCloseAutoFocus={(event) => event.preventDefault()}
					className="top-0 left-0 h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 content-start gap-0 rounded-none bg-background p-0 shadow-none"
				>
					<CheckContent {...props} check={shown} dialog />
				</DialogContent>
			)}
		</Dialog>
	);
}
