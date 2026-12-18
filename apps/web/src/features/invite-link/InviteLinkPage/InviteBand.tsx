import { Building2, HardHat } from "lucide-react";
import type { ReactNode } from "react";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ALL_PROJECTS, ROLE_LABELS } from "@/features/people/peopleText";
import type { OpenInvite } from "../api";

function InviteChip({ children }: { children: ReactNode }) {
	return (
		<li className="inline-flex min-h-8 min-w-0 items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 text-sm font-medium wrap-anywhere min-[900px]:ring-1 min-[900px]:ring-white/35 min-[900px]:backdrop-blur-sm">
			{children}
		</li>
	);
}

export function InviteBand({
	invitedBy,
	invitedByImage,
	invitation,
}: OpenInvite) {
	const { organizationName, role, projects } = invitation;
	const projectNames =
		role === "admin"
			? [ALL_PROJECTS]
			: [...new Set(projects.map(({ name }) => name))];

	return (
		<div className="grid min-w-0 gap-4 min-[900px]:gap-5">
			<div className="flex items-center gap-3 min-[900px]:flex-col min-[900px]:items-start min-[900px]:gap-5">
				{invitedBy ? (
					<PersonAvatar
						name={invitedBy}
						image={invitedByImage}
						size="lg"
						loading="lazy"
						className="ring-2 ring-white/85 min-[900px]:size-16"
					/>
				) : (
					<Avatar
						aria-hidden="true"
						size="lg"
						className="ring-2 ring-white/85 min-[900px]:size-16"
					>
						<AvatarFallback>
							<Building2 className="size-5" />
						</AvatarFallback>
					</Avatar>
				)}
				<p className="text-lg/snug wrap-anywhere [text-shadow:0_1px_3px_rgb(0_0_0/45%)] min-[900px]:text-4xl/snug">
					{invitedBy ? (
						<>
							<strong>{invitedBy}</strong> convidou você para a{" "}
						</>
					) : (
						"Você recebeu um convite para a "
					)}
					<strong>{organizationName}</strong>
				</p>
			</div>
			<ul aria-label="O convite" className="flex flex-wrap gap-2">
				<InviteChip>
					<HardHat aria-hidden="true" className="size-4 shrink-0" />
					{ROLE_LABELS[role]}
				</InviteChip>
				{projectNames.map((name) => (
					<InviteChip key={name}>
						<Building2 aria-hidden="true" className="size-4 shrink-0" />
						{name}
					</InviteChip>
				))}
			</ul>
		</div>
	);
}
