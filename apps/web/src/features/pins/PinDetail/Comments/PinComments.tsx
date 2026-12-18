import type { PinEvent } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { toast } from "sonner";
import { LoadFailure } from "@/components/LoadFailure";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useClearSessionDraft, useSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import {
	acceptPinComment,
	commentTooLong,
	useCommentMutation,
} from "../../api/pinComments";
import { pinEventsQueryOptions } from "../../api/pinEvents";
import { pinWriteError } from "../../api/updatePin";
import { PIN_DELIVERED, PIN_GONE } from "../../pinText";
import { actionOf, authorOf } from "./pinLine";

const TOO_LONG = "O comentário cabe em 500 caracteres.";

export function PinComments({
	projectId,
	pinId,
	canComment,
	onGone,
}: {
	projectId: string;
	pinId: string;
	canComment: boolean;
	onGone: () => void;
}) {
	const query = useQuery(pinEventsQueryOptions(projectId, pinId));
	const items = query.data?.items;

	return (
		<section
			aria-labelledby="pin-comments-title"
			className="grid gap-(--space-3)"
		>
			<h3 id="pin-comments-title" className="text-base font-semibold">
				Comentários
			</h3>
			{items ? <History items={items} /> : <HistoryRead query={query} />}
			{canComment && (
				<CommentForm projectId={projectId} pinId={pinId} onGone={onGone} />
			)}
		</section>
	);
}

function History({ items }: { items: readonly PinEvent[] }) {
	if (items.length === 0) return null;
	return (
		<ul aria-label="Histórico" className="grid gap-(--space-3)">
			{items.map((event) => (
				<HistoryItem key={event.id} event={event} />
			))}
		</ul>
	);
}

function HistoryItem({ event }: { event: PinEvent }) {
	if (event.type === "comment") {
		return (
			<li className="flex items-start gap-(--space-3)">
				<PersonAvatar
					name={event.authorName}
					image={event.authorImage}
					loading="lazy"
				/>
				<span className="grid min-w-0 gap-0.5">
					<span className="text-sm font-semibold">
						{authorOf(event.authorName)}
					</span>
					<span className="text-base">{event.text}</span>
				</span>
			</li>
		);
	}
	const action = actionOf(event.type);
	const Icon = action.icon;
	return (
		<li className="flex items-center gap-2 text-sm">
			<span
				aria-hidden="true"
				className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
			>
				<Icon className="size-4" />
			</span>
			<span>
				<span className="font-medium text-foreground">{action.label}</span>
				<span className="text-muted-foreground">{` · ${authorOf(event.authorName)}`}</span>
			</span>
		</li>
	);
}

function HistoryRead({
	query,
}: {
	query: {
		isError: boolean;
		isFetching: boolean;
		fetchStatus: "fetching" | "paused" | "idle";
		refetch: () => unknown;
	};
}) {
	const state = firstLoadState(query);
	if (state === "loading") {
		return (
			<div role="status" aria-busy="true" aria-label="Carregando comentários">
				<Skeleton className="h-16 w-full rounded-xl" />
			</div>
		);
	}
	return (
		<LoadFailure
			state={state}
			title="Não foi possível carregar os comentários"
			onRetry={() => void query.refetch()}
		/>
	);
}

function CommentForm({
	projectId,
	pinId,
	onGone,
}: {
	projectId: string;
	pinId: string;
	onGone: () => void;
}) {
	const send = useCommentMutation(projectId);
	const clearDraft = useClearSessionDraft("comment-pin");
	const restored = useSessionDraft("comment-pin", (variables) => {
		const fields = acceptPinComment(variables);
		if (!fields || fields.pinId !== pinId) return undefined;
		return fields.text;
	});
	const [text, setText] = useState(restored ?? "");
	const [error, setError] = useState<string>();
	const failed = send.isError && pinWriteError(send.error) === "other";

	function discard(event: KeyboardEvent<HTMLFormElement>) {
		if (event.key !== "Escape" || send.isPending) return;
		event.preventDefault();
		clearDraft();
		setText("");
		setError(undefined);
	}

	function submit() {
		const trimmed = text.trim();
		if (trimmed.length === 0) return;
		if (commentTooLong(text)) return setError(TOO_LONG);
		send.mutate(
			{ pinId, text: trimmed },
			{
				onSuccess: () => {
					setText("");
					setError(undefined);
				},
				onError: (failure) => meetCommentError(failure, onGone),
			},
		);
	}

	return (
		<form
			className="grid gap-2"
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
			onKeyDown={discard}
		>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>
						{"Não foi possível enviar.\nConfira sua conexão e tente de novo."}
					</AlertDescription>
				</Alert>
			)}
			<Field>
				<div className="flex items-center gap-2">
					<Input
						aria-label="Comentário"
						placeholder="Escrever comentário"
						value={text}
						disabled={send.isPending}
						aria-invalid={error !== undefined}
						onChange={(event) => {
							setError(undefined);
							setText(event.target.value);
						}}
					/>
					<Button
						type="submit"
						size="icon"
						aria-label="Enviar comentário"
						disabled={send.isPending}
					>
						<Send aria-hidden="true" />
					</Button>
				</div>
				<FieldError>{error}</FieldError>
			</Field>
		</form>
	);
}

function meetCommentError(failure: unknown, onGone: () => void) {
	const kind = pinWriteError(failure);
	if (kind === "delivered") {
		toast(PIN_DELIVERED);
		return;
	}
	if (kind === "gone") {
		toast(PIN_GONE);
		onGone();
	}
}
