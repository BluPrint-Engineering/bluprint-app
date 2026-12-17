import { createFileRoute } from "@tanstack/react-router";
import {
	AuthShell,
	ForgotPasswordPage,
	warmCurrentTheme,
} from "@/features/auth";

export const Route = createFileRoute("/forgot-password")({
	beforeLoad: () => warmCurrentTheme(),
	component: RouteComponent,
});

function RouteComponent() {
	return (
		<AuthShell>
			<ForgotPasswordPage />
		</AuthShell>
	);
}
