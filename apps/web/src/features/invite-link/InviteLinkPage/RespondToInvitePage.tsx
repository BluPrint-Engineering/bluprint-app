import { Check, CircleAlert } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { authCardClassName } from "@/features/auth/components/AuthShell";
import { ApiError } from "@/lib/api";
import { invitationProblem, respondToInvitation } from "../api";

type Answer = Parameters<typeof respondToInvitation>[1];

interface RespondToInviteProps {
	id: string;
	onOrganizationConflict: () => void;
	onLinkChanged: () => void;
	onAnswered: (answer: Answer) => Promise<void>;
}

export function RespondToInvitePage({
	id,
	onOrganizationConflict,
	onLinkChanged,
	onAnswered,
}: RespondToInviteProps) {
	const [pending, setPending] = useState<Answer | null>(null);
	const [failed, setFailed] = useState(false);

	async function respond(answer: Answer) {
		setPending(answer);
		setFailed(false);
		try {
			await respondToInvitation(id, answer);
		} catch (error) {
			setPending(null);
			const conflict = invitationProblem(error, 409);
			const sessionEnded = error instanceof ApiError && error.status === 401;
			if (conflict === "ALREADY_IN_ORGANIZATION" && answer === "accept")
				onOrganizationConflict();
			else if (
				conflict === "INVITATION_NOT_OPEN" ||
				invitationProblem(error, 404) === "INVITATION_NOT_FOUND" ||
				sessionEnded
			)
				onLinkChanged();
			else setFailed(true);
			return;
		}
		await onAnswered(answer);
	}

	return (
		<Card className={authCardClassName}>
			<CardHeader>
				<h1 className="text-2xl font-semibold tracking-tight">
					Aceitar o convite?
				</h1>
			</CardHeader>
			<CardContent className="grid gap-2">
				{failed && (
					<Alert variant="destructive">
						<CircleAlert aria-hidden="true" />
						<AlertTitle>Não foi possível responder ao convite.</AlertTitle>
						<AlertDescription>
							Confira sua conexão e tente de novo.
						</AlertDescription>
					</Alert>
				)}
				<Button
					size="lg"
					disabled={pending !== null}
					onClick={() => void respond("accept")}
				>
					{pending === "accept" ? (
						<Spinner aria-hidden="true" />
					) : (
						<Check aria-hidden="true" />
					)}
					Aceitar e entrar
				</Button>
				<Button
					size="lg"
					variant="ghost"
					disabled={pending !== null}
					onClick={() => void respond("decline")}
				>
					{pending === "decline" && <Spinner aria-hidden="true" />}
					Recusar
				</Button>
			</CardContent>
		</Card>
	);
}
