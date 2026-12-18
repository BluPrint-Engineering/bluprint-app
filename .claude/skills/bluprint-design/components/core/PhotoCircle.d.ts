import type * as React from "react";

/** The profile photo as a button. Without a photo: initials and a camera badge; with one: a three-dots badge. */
export interface PhotoCircleProps extends Omit<React.ComponentPropsWithoutRef<"button">, "children"> {
  name: string;
  /** Photo URL; omit or null for the initials. */
  src?: string | null;
}
export declare function PhotoCircle(props: PhotoCircleProps): JSX.Element;
