import { createFileRoute } from "@tanstack/react-router";
import { TeamPage } from "@/features/team";

export const Route = createFileRoute(
	"/_authenticated/projects/$projectId/team",
)({
	component: RouteComponent,
});

function RouteComponent() {
	const { projectId } = Route.useParams();
	const { session } = Route.useRouteContext();
	return <TeamPage projectId={projectId} viewerId={session.user.id} />;
}
