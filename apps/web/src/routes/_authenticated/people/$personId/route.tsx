import { createFileRoute, redirect } from "@tanstack/react-router";
import { PersonPage } from "@/features/people";

export const Route = createFileRoute("/_authenticated/people/$personId")({
	beforeLoad: ({ context, params }) => {
		if (params.personId === context.session.user.id) {
			throw redirect({ to: "/people", replace: true });
		}
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { personId } = Route.useParams();
	return <PersonPage personId={personId} />;
}
