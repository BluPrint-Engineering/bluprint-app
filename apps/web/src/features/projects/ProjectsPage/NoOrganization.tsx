import { useQuery } from "@tanstack/react-query";
import { Building, CircleAlert, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { StateBlock } from "@/components/StateBlock";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { type FirstLoad, firstLoadState } from "@/lib/firstLoadState";
import { pendingInvitationsQueryOptions } from "../pendingInvitationsApi";
import { InvitationCard } from "./InvitationCard";
import { useInvitationReplies } from "./useInvitationReplies";

const MAIN =
	"mx-auto flex w-full flex-1 max-w-(--content-max-wide) flex-col gap-(--space-4) px-(--page-pad) pt-(--space-5) pb-[calc(var(--space-8)+var(--bottom-bar-height))] md:gap-(--space-5) md:px-(--page-pad-desktop) md:pt-(--space-8) md:pb-(--space-12)";

export function ProjectsPageFrame({ children }: { children: ReactNode }) {
	return (
		<main className={MAIN}>
			<div className="flex min-h-(--tap-min) min-w-0 items-baseline">
				<h1 className="text-2xl leading-tight font-semibold tracking-tight md:text-3xl">
					Obras
				</h1>
			</div>
			{children}
		</main>
	);
}

function LoadPlaceholder({ query }: { query: FirstLoad }) {
	const state = firstLoadState(query);
	if (state === "failed") {
		return (
			<StateBlock
				role="alert"
				icon={CircleAlert}
				title="Não foi possível carregar seus convites"
				description="Confira sua conexão e tente de novo."
			>
				<Button size="lg" onClick={() => query.refetch()}>
					Tentar de novo
				</Button>
			</StateBlock>
		);
	}
	if (state === "offline") {
		return (
			<StateBlock
				icon={WifiOff}
				title="Sem conexão."
				description="Continuamos assim que a internet voltar."
			/>
		);
	}
	return (
		<Skeleton
			role="status"
			aria-label="Carregando convites"
			className="h-40 w-full md:max-w-[480px]"
		/>
	);
}

function EmptyInvitations() {
	return (
		<StateBlock
			icon={Building}
			title="Nenhuma obra ainda"
			description="Quando alguém convidar você, o convite aparece aqui."
		/>
	);
}

export function NoOrganization() {
	const invitations = useQuery(pendingInvitationsQueryOptions());
	const replies = useInvitationReplies();
	const shown = (invitations.data?.invitations ?? []).filter(
		(invitation) => !replies.gone.has(invitation.id),
	);

	let content: ReactNode;
	if (!invitations.data) {
		content = <LoadPlaceholder query={invitations} />;
	} else if (shown.length === 0) {
		content = <EmptyInvitations />;
	} else {
		content = (
			<ul
				aria-label="Convites"
				className="grid gap-(--space-4) md:max-w-[480px]"
			>
				{shown.map((invitation) => (
					<InvitationCard
						key={invitation.id}
						invitation={invitation}
						busy={replies.busy}
						failed={replies.failedId === invitation.id}
						onAccept={() => replies.accept(invitation)}
						onDecline={() => replies.decline(invitation)}
					/>
				))}
			</ul>
		);
	}

	return <ProjectsPageFrame>{content}</ProjectsPageFrame>;
}
