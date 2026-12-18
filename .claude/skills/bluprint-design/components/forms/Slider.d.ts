import type * as React from "react";

/** A range control with a 44px touch target. Always pass `aria-label`; it works with the arrow, Home and End keys. */
export interface SliderProps extends Omit<React.ComponentPropsWithoutRef<"input">, "type"> {}
export declare function Slider(props: SliderProps): JSX.Element;
