import type { DefaultRole, MyInvitation } from "@bluprint/shared";
import { Building2, Check, HardHat, type LucideIcon } from "lucide-react";
import type * as React from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { initialsOf } from "@/utils/initialsOf";

const ROLE_LABEL: Record<DefaultRole, string> = {
	admin: "Admin",
	manager: "Gerente",
	assistant: "Assistente",
};

export const ALL_PROJECTS = "Todas as obras";

export const REPLY_FAILED =
	"Não foi possível responder ao convite. Confira sua conexão e tente de novo.";

function Chip({
	icon: Icon,
	role = false,
	children,
}: {
	icon: LucideIcon;
	role?: boolean;
	children: React.ReactNode;
}) {
	return (
		<span
			className={
				role
					? "inline-flex min-h-7 items-center gap-1.5 rounded-full bg-accent px-2.5 text-sm font-medium text-accent-foreground"
					: "inline-flex min-h-7 items-center gap-1.5 rounded-full bg-muted px-2.5 text-sm text-foreground"
			}
		>
			<Icon aria-hidden="true" className="size-3.5" />
			{children}
		</span>
	);
}

function ProjectChips({ invitation }: { invitation: MyInvitation }) {
	if (invitation.role === "admin") {
		return <Chip icon={Building2}>{ALL_PROJECTS}</Chip>;
	}
	return invitation.projects.map((project) => (
		<Chip key={project.name} icon={Building2}>
			{project.name}
		</Chip>
	));
}

export function InvitationCard({
	invitation,
	busy,
	failed,
	onAccept,
	onDecline,
}: {
	invitation: MyInvitation;
	busy: boolean;
	failed: boolean;
	onAccept: () => void;
	onDecline: () => void;
}) {
	return (
		<li className="grid gap-(--space-3) rounded-xl bg-card p-(--space-4) shadow-(--ring-hairline)">
			<div className="flex min-w-0 items-center gap-(--space-3)">
				<Avatar>
					<AvatarFallback>{initialsOf(invitation.invitedBy)}</AvatarFallback>
				</Avatar>
				<div className="grid min-w-0 gap-0.5">
					<p className="text-base leading-snug text-pretty">
						<strong className="font-semibold">{invitation.invitedBy}</strong>
						{" convidou você"}
					</p>
					<p className="inline-flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
						<Building2 aria-hidden="true" className="size-3.5 shrink-0" />
						<span className="truncate">{invitation.organizationName}</span>
					</p>
				</div>
			</div>
			<div className="flex flex-wrap gap-(--space-2)">
				<Chip icon={HardHat} role>
					{ROLE_LABEL[invitation.role]}
				</Chip>
				<ProjectChips invitation={invitation} />
			</div>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>{REPLY_FAILED}</AlertDescription>
				</Alert>
			)}
			<div className="grid grid-cols-2 gap-(--space-2) pt-(--space-1)">
				<Button
					type="button"
					variant="outline"
					size="lg"
					disabled={busy}
					onClick={onDecline}
				>
					Recusar
				</Button>
				<Button type="button" size="lg" disabled={busy} onClick={onAccept}>
					<Check aria-hidden="true" className="size-5" />
					Aceitar
				</Button>
			</div>
		</li>
	);
}
