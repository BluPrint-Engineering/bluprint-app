import * as React from "react";
import { Logo } from "@/components/brand/Logo";
import { useTheme } from "@/lib/useTheme";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { warmOtherTheme } from "./warmAuthAssets";

export const authCardClassName =
	"gap-(--space-5) overflow-visible rounded-none bg-transparent py-0 ring-0 " +
	"[&_[data-slot=card-header]]:px-0 [&_[data-slot=card-content]]:px-0 " +
	"[&_[data-slot=card-footer]]:justify-center [&_[data-slot=card-footer]]:border-0 [&_[data-slot=card-footer]]:bg-transparent [&_[data-slot=card-footer]]:p-(--space-2) " +
	"min-[900px]:overflow-hidden min-[900px]:rounded-xl min-[900px]:bg-card min-[900px]:py-(--card-spacing) min-[900px]:ring-1 min-[900px]:ring-foreground/10 " +
	"min-[900px]:[&_[data-slot=card-header]]:px-(--card-spacing) min-[900px]:[&_[data-slot=card-content]]:px-(--card-spacing) " +
	"min-[900px]:[&_[data-slot=card-footer]]:border-t min-[900px]:[&_[data-slot=card-footer]]:bg-muted/50 min-[900px]:[&_[data-slot=card-footer]]:p-(--card-spacing)";

export function AuthShell({
	children,
	bandContent,
}: {
	children: React.ReactNode;
	bandContent?: React.ReactNode;
}) {
	const { dark, toggle } = useTheme();

	React.useEffect(() => warmOtherTheme(dark), [dark]);

	return (
		<div className="relative flex min-h-dvh flex-col min-[900px]:flex-row min-[900px]:items-stretch">
			<aside
				className={cn(
					"grid justify-items-center gap-(--space-3) px-(--page-pad) pb-(--brand-band-pad) text-white min-[900px]:flex-none min-[900px]:basis-[44%] min-[900px]:justify-items-start min-[900px]:gap-(--space-6) min-[900px]:px-(--space-10)",
					bandContent
						? "min-[900px]:content-start min-[900px]:pt-(--space-5) min-[900px]:pb-(--space-12)"
						: "min-[900px]:content-between min-[900px]:py-(--space-12)",
				)}
				style={{
					backgroundImage: "var(--brand-band-bleed), var(--brand-band)",
				}}
			>
				<div aria-hidden="true" className="auth-art" />
				<header
					className={cn(
						"flex min-h-12 w-full items-center text-white/90",
						bandContent
							? "relative z-1 justify-between"
							: "justify-end min-[900px]:absolute min-[900px]:top-2.5 min-[900px]:right-2.5 min-[900px]:z-3 min-[900px]:min-h-0 min-[900px]:w-auto",
					)}
					style={{
						paddingTop: "max(var(--space-1), env(safe-area-inset-top))",
					}}
				>
					{bandContent && (
						<img
							src="/brand/logo-lockup-white.svg"
							alt="BluPrint"
							className="h-7 w-auto min-[900px]:h-9"
						/>
					)}
					<ThemeToggle
						dark={dark}
						onToggle={toggle}
						onBrandBand={!!bandContent}
					/>
				</header>
				{bandContent ? (
					<div className="relative z-1 w-full min-w-0">{bandContent}</div>
				) : (
					<>
						<span
							aria-hidden="true"
							className="grid size-18 place-items-center rounded-full bg-(--brand-badge-surface) shadow-(--brand-badge-shadow) transition-[background,box-shadow] duration-(--duration) ease-(--ease-out) min-[900px]:hidden"
						>
							<Logo tone={dark ? "white" : "gradient"} size={44} />
						</span>
						<img
							src="/brand/wordmark-white.svg"
							alt="BluPrint"
							className="block h-9 w-auto min-[900px]:hidden"
						/>
						<img
							src="/brand/logo-lockup-white.svg"
							alt="BluPrint"
							className="relative z-1 hidden h-13.5 w-auto self-center min-[900px]:block"
						/>
					</>
				)}
			</aside>
			<main className="flex flex-1 place-items-start justify-center px-(--page-pad) pt-(--space-6) pb-(--space-10) min-[900px]:relative min-[900px]:place-items-center min-[900px]:px-(--page-pad-desktop) min-[900px]:py-(--page-pad-desktop)">
				<div className="w-full max-w-(--content-max)">{children}</div>
			</main>
		</div>
	);
}
