import { createFileRoute } from "@tanstack/react-router";
import { ContractorsPage } from "@/features/contractors";

export const Route = createFileRoute(
	"/_authenticated/projects/$projectId/contractors",
)({
	component: RouteComponent,
});

function RouteComponent() {
	const { projectId } = Route.useParams();
	return <ContractorsPage projectId={projectId} />;
}
