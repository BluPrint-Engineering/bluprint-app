import { Command as CommandPrimitive } from "cmdk";
import { CheckIcon, SearchIcon } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

function Command({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive>) {
	return (
		<CommandPrimitive
			data-slot="command"
			className={cn("flex min-h-0 flex-col", className)}
			{...props}
		/>
	);
}

function CommandInput({
	className,
	wrapperClassName,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Input> & {
	wrapperClassName?: string;
}) {
	return (
		<div
			data-slot="command-input-wrapper"
			className={cn(
				"flex shrink-0 items-center gap-(--space-2) px-(--space-3)",
				wrapperClassName,
			)}
		>
			<SearchIcon
				aria-hidden="true"
				className="size-4.5 shrink-0 text-muted-foreground"
			/>
			<CommandPrimitive.Input
				data-slot="command-input"
				className={cn(
					"h-full w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground",
					className,
				)}
				{...props}
			/>
		</div>
	);
}

function CommandList({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
	return (
		<CommandPrimitive.List
			data-slot="command-list"
			className={cn(
				"overflow-x-hidden overflow-y-auto overscroll-contain outline-none",
				className,
			)}
			{...props}
		/>
	);
}

function CommandEmpty({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
	return (
		<CommandPrimitive.Empty
			data-slot="command-empty"
			className={cn(
				"px-(--space-3) py-(--space-3) text-muted-foreground [overflow-wrap:anywhere]",
				className,
			)}
			{...props}
		/>
	);
}

// cmdk spends `aria-selected` on the highlighted item, so the chosen one is `aria-checked`
function CommandItem({
	className,
	children,
	checked,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Item> & { checked: boolean }) {
	return (
		<CommandPrimitive.Item
			data-slot="command-item"
			aria-checked={checked}
			className={cn(
				"flex min-h-(--tap-min) cursor-default items-center gap-(--space-3) rounded-md px-(--space-3) outline-none select-none data-[selected=true]:bg-muted",
				className,
			)}
			{...props}
		>
			<span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
				{children}
			</span>
			{checked && (
				<CheckIcon aria-hidden="true" className="size-4.5 text-primary" />
			)}
		</CommandPrimitive.Item>
	);
}

export { Command, CommandEmpty, CommandInput, CommandItem, CommandList };
