import type { ReactNode } from "react";
import { LockLine } from "@/components/LockLine";
import { BackLink, PageBand } from "@/components/PageBand";
import { Skeleton } from "@/components/ui/skeleton";
import { LOCKED, TITLE } from "./contractorsText";

export function ContractorsHeader({
	projectId,
	projectName,
	locked = false,
	action,
}: {
	projectId: string;
	projectName?: string | undefined;
	locked?: boolean;
	action?: ReactNode;
}) {
	return (
		<PageBand>
			<BackLink
				to="/projects/$projectId/configuration"
				params={{ projectId }}
				activeOptions={{ exact: true }}
			>
				Configuração da obra
			</BackLink>
			<div className="flex flex-wrap items-end justify-between gap-(--space-3)">
				<div className="grid min-w-0 gap-(--space-2)">
					<h1 className="text-[1.75rem] leading-[1.15] font-semibold tracking-tight text-balance md:text-4xl">
						{TITLE}
					</h1>
					{projectName === undefined ? (
						<Skeleton className="h-5 w-40" />
					) : (
						<p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
							{projectName}
						</p>
					)}
					{locked && <LockLine>{LOCKED}</LockLine>}
				</div>
				{action}
			</div>
		</PageBand>
	);
}
