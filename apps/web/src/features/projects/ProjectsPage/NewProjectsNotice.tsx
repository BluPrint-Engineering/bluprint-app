import type { NewProject } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Building2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/utils/initialsOf";
import {
	newProjectsQueryOptions,
	useDismissNewProjects,
} from "../newProjectsApi";
import { joinedNames, uniqueAdders } from "./newProjectsNoticeCopy";

const COLLAPSE_MS = 280;

function prefersReducedMotion(): boolean {
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function NoticeText({ projects }: { projects: readonly NewProject[] }) {
	const adders = uniqueAdders(projects);
	const who = joinedNames(adders);
	if (projects.length === 1) {
		return (
			<p className="min-w-0 flex-1 text-sm leading-snug">
				<strong className="font-semibold">{who}</strong>
				{" adicionou você à "}
				<strong className="font-semibold">{projects[0]?.name}</strong>
			</p>
		);
	}
	const verb = adders.length === 1 ? "adicionou" : "adicionaram";
	return (
		<p className="min-w-0 flex-1 text-sm leading-snug">
			<strong className="font-semibold">
				{`Você entrou em ${projects.length} obras novas`}
			</strong>
			<br />
			{`${who} ${verb} você.`}
		</p>
	);
}

function NoticeMark({ projects }: { projects: readonly NewProject[] }) {
	const adders = uniqueAdders(projects);
	if (adders.length === 1) {
		const name = adders[0] ?? "";
		return (
			<Avatar size="sm" className="bg-card text-primary">
				<AvatarFallback className="bg-card text-primary">
					{initialsOf(name)}
				</AvatarFallback>
			</Avatar>
		);
	}
	return (
		<span
			aria-hidden="true"
			className="grid size-8 shrink-0 place-items-center rounded-full bg-card text-primary"
		>
			<Building2 className="size-[18px]" />
		</span>
	);
}

export function NewProjectsNotice() {
	const query = useQuery(newProjectsQueryOptions());
	const dismiss = useDismissNewProjects();
	const [leaving, setLeaving] = useState(false);
	const held = useRef<NewProject[]>([]);
	const hideTimer = useRef<number | undefined>(undefined);
	const projects = query.data?.projects ?? [];
	if (projects.length > 0) held.current = projects;

	useEffect(
		() => () => {
			if (hideTimer.current !== undefined) {
				window.clearTimeout(hideTimer.current);
			}
		},
		[],
	);

	function close() {
		if (dismiss.isPending || leaving) return;
		if (prefersReducedMotion()) {
			dismiss.mutate();
			return;
		}
		const started = performance.now();
		setLeaving(true);
		dismiss.mutate(undefined, {
			onError: () => setLeaving(false),
			onSuccess: () => {
				const wait = Math.max(0, COLLAPSE_MS - (performance.now() - started));
				hideTimer.current = window.setTimeout(() => setLeaving(false), wait);
			},
		});
	}

	const shown = projects.length > 0 ? projects : held.current;
	if (shown.length === 0 || (projects.length === 0 && !leaving)) return null;

	return (
		<div
			data-leaving={leaving ? "true" : "false"}
			className={cn(
				"grid transition-[grid-template-rows,opacity,margin] duration-(--duration-slow) ease-out motion-reduce:transition-none",
				leaving
					? "-mt-(--space-4) grid-rows-[0fr] opacity-0 md:-mt-(--space-5)"
					: "grid-rows-[1fr] opacity-100",
			)}
		>
			<div className="min-h-0 overflow-hidden">
				<div
					role="status"
					className="flex items-center gap-(--space-3) rounded-lg bg-accent py-(--space-2) pr-(--space-1) pl-(--space-3) text-accent-foreground"
				>
					<NoticeMark projects={shown} />
					<NoticeText projects={shown} />
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Fechar aviso"
						onClick={close}
					>
						<X aria-hidden="true" className="size-[18px]" />
					</Button>
				</div>
			</div>
		</div>
	);
}
