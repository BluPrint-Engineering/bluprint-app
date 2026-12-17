import { Search, X } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function PeopleSearch({
	value,
	onChange,
	desktop,
}: {
	value: string;
	onChange: (value: string) => void;
	desktop: boolean;
}) {
	const field = useRef<HTMLInputElement>(null);
	return (
		<div className={cn("relative", desktop && "max-w-90")}>
			<Search
				aria-hidden="true"
				className="pointer-events-none absolute top-1/2 left-2.5 size-4.5 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				ref={field}
				type="text"
				enterKeyHint="search"
				autoComplete="off"
				placeholder="Buscar por nome ou e-mail"
				aria-label="Buscar por nome ou e-mail"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				className={cn(
					"pr-10 pl-9",
					desktop && "h-(--control-h-sm) text-sm md:text-sm",
				)}
			/>
			{value !== "" && (
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label="Limpar busca"
					onClick={() => {
						onChange("");
						field.current?.focus();
					}}
					className="absolute top-1/2 right-0.5 -translate-y-1/2"
				>
					<X aria-hidden="true" className="size-4.5" />
				</Button>
			)}
		</div>
	);
}
