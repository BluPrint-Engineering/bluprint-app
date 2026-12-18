import { createFileRoute } from "@tanstack/react-router";
import { ChangePasswordPage } from "@/features/account/ChangePasswordPage/ChangePasswordPage";

export const Route = createFileRoute("/_authenticated/profile/password")({
	component: ChangePasswordPage,
});
