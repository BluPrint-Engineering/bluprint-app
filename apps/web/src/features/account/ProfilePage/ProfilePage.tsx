import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, KeyRound } from "lucide-react";
import { BackLink, PageMain } from "@/components/PageBand";
import { TitleBand } from "@/components/TitleBand";
import { Card } from "@/components/ui/card";
import { firstLoadState } from "@/lib/firstLoadState";
import type { AccountUser } from "../AppLayout/UserMenu";
import { organizationQueryOptions } from "../api";
import { DeleteAccount } from "../DeleteAccount/DeleteAccount";
import { ProfileForm } from "./ProfileForm";

export function ProfilePage({ user }: { user: AccountUser }) {
	const organization = useQuery(organizationQueryOptions);
	const company =
		organization.data?.name ??
		(firstLoadState(organization) === "loading" ? undefined : null);
	return (
		<>
			<TitleBand
				back={
					<BackLink to="/projects" activeOptions={{ exact: true }}>
						Obras
					</BackLink>
				}
				title="Meu perfil"
				meta={company}
			/>
			<PageMain>
				<ProfileForm user={user}>
					<Card className="mt-(--space-2) gap-0 py-0 text-base">
						<ul>
							<li className="border-t border-border first:border-t-0">
								<Link
									to="/profile/password"
									className="flex min-h-14 items-center gap-3 pr-3 pl-4 transition-colors duration-(--duration-fast) ease-standard outline-none hover:bg-muted focus-visible:shadow-[inset_0_0_0_2px_var(--ring)]"
								>
									<KeyRound
										className="size-5 text-muted-foreground"
										aria-hidden="true"
									/>
									<span className="flex-1">Trocar senha</span>
									<ChevronRight
										className="size-5 text-muted-foreground"
										aria-hidden="true"
									/>
								</Link>
							</li>
							<li className="border-t border-border first:border-t-0">
								<DeleteAccount />
							</li>
						</ul>
					</Card>
				</ProfileForm>
			</PageMain>
		</>
	);
}
