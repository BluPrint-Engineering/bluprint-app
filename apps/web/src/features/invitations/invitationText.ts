import type { DefaultRole } from "@bluprint/shared";
import type { InvitationFailure } from "./api";

export const INVITATIONS = "Convites";
export const INVITE_MARK = "Convite";
export const NOT_SENT = "Não enviado";
export const EXPIRED = "Vencido";
export const RESEND = "Reenviar";
export const CANCEL_INVITATION = "Cancelar convite";
export const CANCELLED = "Convite cancelado";
export const UNDO = "Desfazer";
export const ALL_PROJECTS = "Todas as obras";

export const ROLE_NAMES: Record<DefaultRole, string> = {
	admin: "Admin",
	manager: "Gerente",
	assistant: "Assistente",
};

const NOT_PENDING = "Este convite não está mais pendente.";
const FORBIDDEN = "Você não pode mais mudar este convite.";
const NOT_UNDOABLE = "Este convite não pode mais ser desfeito.";
const SAVE_FAILED =
	"Não foi possível salvar.\nConfira sua conexão e tente de novo.";

export const RESEND_FAILED: Record<InvitationFailure, string> = {
	"too-soon": "Espere 1 minuto para reenviar.",
	"not-sent": "O e-mail não saiu.\nTente de novo em 1 minuto.",
	gone: NOT_PENDING,
	forbidden: FORBIDDEN,
	"already-pending": SAVE_FAILED,
	"not-cancelled": SAVE_FAILED,
	failed: SAVE_FAILED,
};

export const CANCEL_FAILED: Record<InvitationFailure, string> = {
	...RESEND_FAILED,
	"too-soon": SAVE_FAILED,
	"not-sent": SAVE_FAILED,
};

export const UNDO_FAILED: Record<InvitationFailure, string> = {
	...CANCEL_FAILED,
	gone: NOT_UNDOABLE,
	"not-cancelled": NOT_UNDOABLE,
	"already-pending": "Já existe outro convite pendente para este e-mail.",
};

const dayMonth = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "2-digit",
});

export const resentText = (expiresAt: string) =>
	`Convite reenviado.\nVale até ${dayMonth.format(new Date(expiresAt))}.`;

export const expiresInText = (days: number) =>
	days === 1 ? "Vence em 1 dia" : `Vence em ${days} dias`;

export const invitationCountText = (count: number) =>
	count === 1 ? "1 convite" : `${count} convites`;

export const invitationActionsLabel = (email: string) =>
	`Ações do convite de ${email}`;
