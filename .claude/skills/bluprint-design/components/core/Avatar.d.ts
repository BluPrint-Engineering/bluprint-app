import type * as React from "react";

/** The user's picture, or their initials when there is no photo. Decorative: label the button that holds it. */
export interface AvatarProps extends React.ComponentPropsWithoutRef<"span"> {
  /** Full name; the initials are the first and last word. `null` is a deleted account: a grey circle with a person icon. */
  name?: string | null;
  /** Photo URL. If it fails to load, the initials show instead. */
  src?: string | null;
  /** `sm` 28px · `md` 36px (header) · `lg` 48px (menu header) · `xl` 144px on a phone, 160px from tablet up (profile photo). */
  size?: "sm" | "md" | "lg" | "xl";
}
export declare function Avatar(props: AvatarProps): JSX.Element;
export declare function initialsOf(name: string): string;
