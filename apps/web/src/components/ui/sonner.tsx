import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { cn } from "@/lib/utils";

const Toaster = (props: ToasterProps) => {
	const desktop = useIsDesktop();
	return (
		<Sonner
			// colours come from the tokens, which follow .dark; "system" would read the OS instead of the app's theme
			theme="light"
			// sonner's own stylesheet sets z-index 999999999, over every drawer, dialog and menu. 40 keeps toasts
			// above the page's sticky and fixed bars (z-30) and under those overlays (z-50), which make them inert while open.
			className="z-40!"
			position={desktop ? "bottom-right" : "bottom-center"}
			duration={6000}
			offset={{ bottom: "calc(var(--bottom-bar-height) + 24px)" }}
			mobileOffset={{ bottom: "calc(var(--bottom-bar-height) + 16px)" }}
			closeButton
			icons={{
				success: <CircleCheck />,
				info: <Info />,
				error: <CircleAlert />,
			}}
			toastOptions={{
				unstyled: true,
				closeButtonAriaLabel: "Fechar aviso",
				classNames: {
					toast:
						"flex w-full max-w-sm items-start gap-3 rounded-lg bg-popover py-3 pr-2 pl-4 text-sm leading-normal text-popover-foreground shadow-[var(--ring-hairline),var(--shadow-lg)]",
					icon: "mt-px flex size-5 shrink-0 text-muted-foreground [&_svg]:size-5",
					error: "[&_[data-icon]]:text-destructive",
					success: "[&_[data-icon]]:text-success",
					content: "flex min-w-0 flex-1 flex-col gap-1 py-px",
					title: "whitespace-pre-line",
					description: "text-sm whitespace-pre-line",
					actionButton: cn(
						buttonVariants({ variant: "outline", size: "sm" }),
						"self-center",
					),
					closeButton:
						"order-last -my-2.5 -mr-0.5 grid size-(--icon-tap) shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4.5",
				},
			}}
			{...props}
		/>
	);
};

export { Toaster };
