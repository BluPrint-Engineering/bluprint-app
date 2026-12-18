import { Fragment, type ReactNode } from "react";

export function TextLines({ children }: { children: ReactNode }) {
	if (typeof children !== "string" || !children.includes("\n")) {
		return children;
	}
	const [first, ...rest] = children.split("\n");
	return (
		<span className="block">
			{first}
			{rest.map((line) => (
				<Fragment key={line}>
					{" "}
					<span aria-hidden="true" className="block h-(--space-2)" />
					{line}
				</Fragment>
			))}
		</span>
	);
}
