import { createFileRoute } from "@tanstack/react-router";
import { warmCurrentTheme } from "@/features/auth";
import { InviteLinkPage } from "@/features/invite-link/InviteLinkPage/InviteLinkPage";

export const Route = createFileRoute("/invite/$token")({
	beforeLoad: () => warmCurrentTheme(),
	component: RouteComponent,
});

function RouteComponent() {
	const { token } = Route.useParams();
	return <InviteLinkPage key={token} token={token} />;
}
