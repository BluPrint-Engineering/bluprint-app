One-line: a range control (native `input[type=range]`) styled with the tokens, used for "Aproximar" in the photo crop.

```jsx
<Slider aria-label="Aproximar" min={1} max={4} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
```

- Label it with `aria-label` or a `<Label>`; the track alone says nothing.
- The row is 44px tall so a thumb is easy to grab with one hand.
