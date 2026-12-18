One-line: the "Ajustar foto" area: the photo under a round hole, drag to position, an "Aproximar" slider to zoom.

```jsx
<PhotoCrop src={objectUrl} onChange={({ x, y, size }) => setSquare({ x, y, size })} />
```

- `onChange` gets the square in pixels of the original image, on load and after every drag or zoom. Reducing and uploading is the caller's job.
- The photo never leaves the hole empty: drag and zoom stop at the image edge, and the minimum zoom covers the whole hole.
- Dragging uses pointer events (finger and mouse); the slider answers the arrow, Home and End keys.
