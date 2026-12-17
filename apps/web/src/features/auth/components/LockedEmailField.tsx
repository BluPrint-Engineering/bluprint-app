import { Lock } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function LockedEmailField({ email }: { email: string }) {
	return (
		<Field>
			<FieldLabel htmlFor="email">E-mail</FieldLabel>
			<div className="relative">
				<Input
					id="email"
					type="email"
					autoComplete="username"
					value={email}
					readOnly
					className="bg-muted/40 pr-11"
				/>
				<Lock
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 right-3.5 my-auto size-4 text-muted-foreground"
				/>
			</div>
		</Field>
	);
}
