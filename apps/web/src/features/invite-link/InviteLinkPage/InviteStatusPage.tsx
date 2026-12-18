import { Link } from "@tanstack/react-router";
import { Building2, CircleAlert, CircleCheck, Mail, X } from "lucide-react";
import type { ComponentProps } from "react";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	AuthShell,
	authCardClassName,
} from "@/features/auth/components/AuthShell";
import { AuthStateBlock } from "@/features/auth/components/AuthStateBlock";
import type { InviteLookup } from "../api";

type ClosedInvite = Exclude<InviteLookup, { kind: "open" }>;

function StatusPage(props: ComponentProps<typeof AuthStateBlock>) {
	return (
		<AuthShell>
			<Card className={authCardClassName}>
				<CardContent>
					<AuthStateBlock {...props} />
				</CardContent>
			</Card>
		</AuthShell>
	);
}

export function ClosedInvitePage({ kind, invitedBy }: ClosedInvite) {
	switch (kind) {
		case "expired":
			return (
				<StatusPage
					icon={CircleAlert}
					title="Este convite venceu"
					action={null}
				>
					{invitedBy
						? `Peça um novo a ${invitedBy}.`
						: "Peça um novo a quem convidou você."}
				</StatusPage>
			);
		case "used":
			return (
				<StatusPage
					icon={CircleCheck}
					title="Este convite já foi usado"
					action={
						<Button asChild size="lg">
							<Link to="/login" replace>
								Entrar
							</Link>
						</Button>
					}
				>
					Entre com a sua conta.
				</StatusPage>
			);
		case "cancelled":
			return (
				<StatusPage icon={X} title="Este convite foi cancelado" action={null}>
					Fale com quem convidou você.
				</StatusPage>
			);
	}
}

export function OtherOrganizationPage() {
	return (
		<StatusPage
			icon={Building2}
			title="Este convite não pode ser aceito"
			action={
				<Button asChild size="lg">
					<Link to="/projects" replace>
						Ir para minhas obras
					</Link>
				</Button>
			}
		>
			Sua conta já faz parte de outra construtora.
		</StatusPage>
	);
}

export function OtherEmailPage({
	signOut,
	busy,
	failed,
}: {
	signOut: () => void;
	busy: boolean;
	failed: boolean;
}) {
	return (
		<StatusPage
			icon={Mail}
			title="Este convite é para outro e-mail"
			action={
				<Button size="lg" onClick={signOut} disabled={busy}>
					{busy ? "Saindo…" : "Sair"}
				</Button>
			}
		>
			{failed ? (
				<span role="alert">
					<TextLines>
						{"Não foi possível sair.\nConfira sua conexão e tente de novo."}
					</TextLines>
				</span>
			) : null}
		</StatusPage>
	);
}

export function InviteLoadErrorPage({ retry }: { retry: () => void }) {
	return (
		<StatusPage
			icon={CircleAlert}
			title="Não foi possível abrir o convite."
			action={
				<Button size="lg" onClick={retry}>
					Tentar de novo
				</Button>
			}
		>
			Confira sua conexão e tente de novo.
		</StatusPage>
	);
}
