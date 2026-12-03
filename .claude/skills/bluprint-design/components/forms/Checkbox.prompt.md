One-line: a labelled checkbox whose whole row is the tap target.

```jsx
<Checkbox label="Mostrar detalhes" defaultChecked />
<Checkbox label="Aceito os termos" description="Você pode revisar depois nas configurações." />
```

- **Mixed.** A box that stands for several places, such as one discipline over the units of a floor, shows a dash when it is on at some and off at others, with the count under the label: `Ligada em 3 de 5 locais.` The dash means "each place stays as it is", never a third answer. A tap on the dash checks it, a second unchecks it, a third returns to the dash (ADR 0099). In `apps/web` it is the `Checkbox` with `checked="indeterminate"`, a filled box with a minus that screen readers announce as mixed; this prototype draws only checked and unchecked.
