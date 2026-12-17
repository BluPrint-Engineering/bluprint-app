import { createFileRoute } from "@tanstack/react-router";
import { PeoplePage } from "@/features/people";

export const Route = createFileRoute("/_authenticated/people/")({
	component: RouteComponent,
});

function RouteComponent() {
	const { session } = Route.useRouteContext();
	return <PeoplePage viewerId={session.user.id} />;
}
