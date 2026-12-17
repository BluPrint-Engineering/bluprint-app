import { createFileRoute, useRouter } from "@tanstack/react-router";
import {
	AuthShell,
	leaveDeletedSession,
	ResetPasswordPage,
	warmCurrentTheme,
} from "@/features/auth";

export const Route = createFileRoute("/reset-password/$token")({
	beforeLoad: () => warmCurrentTheme(),
	component: RouteComponent,
});

function RouteComponent() {
	const router = useRouter();
	const { queryClient } = Route.useRouteContext();
	const { token } = Route.useParams();
	return (
		<AuthShell>
			<ResetPasswordPage
				token={token}
				onSaved={async () => {
					await leaveDeletedSession(queryClient);
					await router.navigate({
						to: "/login",
						search: { reset: "done" },
						replace: true,
					});
				}}
			/>
		</AuthShell>
	);
}
