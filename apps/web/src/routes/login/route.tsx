import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import {
	AuthShell,
	discardSession,
	LoginPage,
	peekSession,
	SessionSplash,
	warmCurrentTheme,
} from "@/features/auth";
import { internalPath } from "@/utils/internalPath";

export const Route = createFileRoute("/login")({
	// the keys stay present (as undefined), or the router's parent search merge lets the raw value through
	validateSearch: (
		search,
	): { redirect?: string | undefined; reset?: "done" | undefined } => ({
		redirect: internalPath(search.redirect),
		reset: search.reset === "done" ? "done" : undefined,
	}),
	beforeLoad: async ({ context, search }) => {
		const session = await peekSession(context.queryClient);
		if (session) throw redirect({ href: search.redirect ?? "/projects" });
		warmCurrentTheme();
	},
	pendingComponent: SessionSplash,
	pendingMs: 0,
	component: RouteComponent,
});

function RouteComponent() {
	const router = useRouter();
	const { queryClient } = Route.useRouteContext();
	const { redirect, reset } = Route.useSearch();
	return (
		<AuthShell>
			<LoginPage
				passwordSaved={reset === "done"}
				onSuccess={() => {
					// the cached "no session" would send the guard straight back to the login
					discardSession(queryClient);
					router.history.push(redirect ?? "/projects");
				}}
			/>
		</AuthShell>
	);
}
