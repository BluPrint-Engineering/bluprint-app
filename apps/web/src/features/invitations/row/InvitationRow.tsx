import type { Invitation } from "@bluprint/shared";
import { Ellipsis, RefreshCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
	CANCEL_INVITATION,
	EXPIRED,
	expiresInText,
	invitationActionsLabel,
	NOT_SENT,
	RESEND,
} from "../invitationText";
import { MailAvatar } from "../MailAvatar";
import { invitationMarkerOf } from "./invitationMarker";

export interface InvitationActions {
	onResend: () => void;
	onCancel: () => void;
}

function Marker({ invitation }: { invitation: Invitation }) {
	const marker = invitationMarkerOf(invitation, Date.now());
	if (marker.kind !== "expires") {
		return (
			<Badge variant="destructive">
				{marker.kind === "not-sent" ? NOT_SENT : EXPIRED}
			</Badge>
		);
	}
	return (
		<Badge variant="primary">
			<span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
			{expiresInText(marker.days)}
		</Badge>
	);
}

function InvitationMenu({
	email,
	actions,
}: {
	email: string;
	actions: InvitationActions;
}) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label={invitationActionsLabel(email)}
				>
					<Ellipsis className="size-5" aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-58">
				<DropdownMenuItem onSelect={actions.onResend}>
					<RefreshCw className="size-4.5" aria-hidden="true" />
					{RESEND}
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem variant="destructive" onSelect={actions.onCancel}>
					<X className="size-4.5" aria-hidden="true" />
					{CANCEL_INVITATION}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export function InvitationRow({
	invitation,
	detail,
	projects,
	actions,
}: {
	invitation: Invitation;
	detail: string;
	projects?: string | undefined;
	actions: InvitationActions | undefined;
}) {
	return (
		<li className="flex min-h-16 items-center gap-(--space-3) border-t border-border py-(--space-2) pr-(--space-2) pl-(--space-4) first:border-t-0">
			<MailAvatar />
			<div className="grid min-h-(--tap-min) min-w-0 flex-1 content-center gap-1">
				<span className="truncate text-base font-medium">
					{invitation.email}
				</span>
				<span
					className={cn(
						"flex min-w-0 items-center gap-(--space-2)",
						projects && "flex-wrap gap-y-1",
					)}
				>
					<Marker invitation={invitation} />
					<span className="truncate text-sm text-muted-foreground">
						{detail}
					</span>
				</span>
			</div>
			{projects && (
				<span className="hidden min-w-0 basis-1/3 text-sm text-muted-foreground [overflow-wrap:anywhere] md:block">
					{projects}
				</span>
			)}
			{actions && <InvitationMenu email={invitation.email} actions={actions} />}
		</li>
	);
}
