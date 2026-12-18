One-line: the large profile-photo circle as one button; hover, focus or touch darkens it and writes the action.

```jsx
<PhotoCircle name="Ana Beatriz Souza" onClick={openPicker} />
<PhotoCircle name="Ana Beatriz Souza" src={url} onClick={openMenu} />
```

- No photo: initials + camera badge, action "Adicionar foto". With photo: three-dots badge, action "Trocar ou remover".
- The accessible name is "Adicionar foto" or "Foto de perfil: trocar ou remover"; the text over the circle is decorative.
- 144px on a phone, 160px from tablet up (`Avatar size="xl"`). Colors come from tokens only.
