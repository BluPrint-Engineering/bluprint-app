import { useQuery } from "@tanstack/react-query";
import { BackLink, PageMain } from "@/components/PageBand";
import { TitleBand } from "@/components/TitleBand";
import { firstLoadState } from "@/lib/firstLoadState";
import type { AccountUser } from "../AppLayout/UserMenu";
import { organizationQueryOptions } from "../api";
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
				<ProfileForm user={user} />
			</PageMain>
		</>
	);
}
