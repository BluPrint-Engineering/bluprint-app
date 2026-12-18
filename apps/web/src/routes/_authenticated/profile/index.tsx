import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/features/account";

export const Route = createFileRoute("/_authenticated/profile/")({
	component: RouteComponent,
});

function RouteComponent() {
	const { session } = Route.useRouteContext();
	return <ProfilePage user={session.user} />;
}
