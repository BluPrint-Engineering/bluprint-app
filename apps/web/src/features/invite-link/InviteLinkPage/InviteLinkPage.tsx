import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
	AuthShell,
	LoginPage,
	peekSession,
	SessionSplash,
	signOut,
} from "@/features/auth";
import { InviteSignUpPage } from "../InviteSignUpPage/InviteSignUpPage";
import { InviteBand } from "./InviteBand";
import {
	ClosedInvitePage,
	InviteLoadErrorPage,
	OtherEmailPage,
	OtherOrganizationPage,
} from "./InviteStatusPage";
import { RespondToInvitePage } from "./RespondToInvitePage";
import { useInviteLookup } from "./useInviteLookup";

export function InviteLinkPage({ token }: { token: string }) {
	return (
		<>
			<meta name="referrer" content="no-referrer" />
			<InviteLinkFlow token={token} />
		</>
	);
}

function InviteLinkFlow({ token }: { token: string }) {
	const { state, reload, updateOpen } = useInviteLookup(token);
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const [signingOut, setSigningOut] = useState(false);
	const [signOutFailed, setSignOutFailed] = useState(false);

	async function leave(welcome?: string) {
		queryClient.clear();
		await navigate({ to: "/projects", replace: true });
		if (welcome) toast.success(`Você entrou na ${welcome}`);
	}

	async function signOutAndReload() {
		setSignOutFailed(false);
		setSigningOut(true);
		try {
			const session = await peekSession(queryClient);
			await signOut(session?.user.id);
			queryClient.clear();
			reload();
		} catch {
			setSignOutFailed(true);
		} finally {
			setSigningOut(false);
		}
	}

	if (state.kind === "loading") return <SessionSplash />;
	if (state.kind === "failed") return <InviteLoadErrorPage retry={reload} />;
	if (state.kind !== "open") return <ClosedInvitePage {...state} />;
	if (state.viewer === "other_organization") return <OtherOrganizationPage />;
	if (state.viewer === "other_email")
		return (
			<OtherEmailPage
				signOut={() => void signOutAndReload()}
				busy={signingOut}
				failed={signOutFailed}
			/>
		);

	const { id, email, hasAccount, organizationName } = state.invitation;
	return (
		<AuthShell bandContent={<InviteBand {...state} />}>
			{state.viewer === "invitee" ? (
				<RespondToInvitePage
					id={id}
					onLinkChanged={reload}
					onAnswered={(answer) =>
						leave(answer === "accept" ? organizationName : undefined)
					}
					onOrganizationConflict={() =>
						updateOpen((current) => ({
							...current,
							viewer: "other_organization",
						}))
					}
				/>
			) : hasAccount ? (
				<LoginPage
					invitationEmail={email}
					onSuccess={() => {
						queryClient.clear();
						reload();
					}}
				/>
			) : (
				<InviteSignUpPage
					token={token}
					email={email}
					onSuccess={() => leave(organizationName)}
					onLinkChanged={reload}
					onExistingAccount={() =>
						updateOpen((current) => ({
							...current,
							invitation: { ...current.invitation, hasAccount: true },
						}))
					}
				/>
			)}
		</AuthShell>
	);
}
