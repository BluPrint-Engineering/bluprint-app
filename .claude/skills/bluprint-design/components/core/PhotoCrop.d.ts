import type * as React from "react";

/** The chosen square, in pixels of the original image. */
export interface PhotoCropSquare {
  x: number;
  y: number;
  size: number;
}

/** "Ajustar foto": the photo under a round hole, drag to position, "Aproximar" slider to zoom. It resizes and sends nothing. */
export interface PhotoCropProps extends Omit<React.ComponentPropsWithoutRef<"div">, "onChange"> {
  src: string;
  onChange?: (square: PhotoCropSquare) => void;
}
export declare function PhotoCrop(props: PhotoCropProps): JSX.Element;
