# A discipline batch names only what the person touched, and each box shows what the target has

The batch dialog, on a Local page and in the wizard, used to name every discipline it showed: a ticked box went as "turn on", an unticked one as "turn off". Its boxes opened from the discipline's default, not from what the locations had. So a person who had turned Hidráulica off on a floor, and then unticked only Pintura on the whole tower, turned Hidráulica back on at that floor without touching it. A discipline is now turned back on only when the person turns it back on.

Each box shows what the units and common areas the batch reaches have: ticked when the discipline applies at all of them, empty when at none, and a dash with "Ligada em 3 de 5 locais." when it applies at some. Only a box the person touched is named. A tap on a dash ticks it, a second unticks it, and a third returns it to the dash, which names nothing. A box set back to what every location already has is not named either, and Aplicar stays off until something would change. Changing the floor, the tower or the marked locations rereads the boxes not touched.

The Local page reads that state from the server, `GET /projects/:id/locations/:locationId/subtree-disciplines` on the chosen tower, so the interface still never computes a default ([0085](0085-a-discipline-batch-changes-only-what-it-names.md)). The wizard computes it from the draft with the same shared rule its preview uses, since nothing is saved yet.

Supersedes the adjustment rule of [0087](0087-floor-ranges-and-assignment-rules-exist-only-in-the-draft.md), "turns on and off only the disciplines the dialog showed", and the rule of #241, "the ticked go to turn on, the unticked to turn off".

Requirements: RF-404

## Consequences

- **The server is unchanged for the rule**: it already left a discipline the request did not name as it was. The new read is the only server change.
- **The Local dialog says when it is reading and when the read failed**, with "Tentar de novo"; Aplicar stays off meanwhile. A batch opened on a unit or common area alone needs no read, because its own location already carries its list.
- **A discipline created inside the batch is ticked and named as on**, unless the locations already have it everywhere.
- **After a discipline is created inside the Local batch, the boxes wait for the locations to be read again**, so its box and every other one show what the locations have after the creation, never the state before it. The batch comes back at once and says it is reading, with Cancelar on and Aplicar off, until the location it was opened from and the tower are read again, through a lost connection and a batch closed and opened again; a read that fails says so. Creating a discipline, inside the batch or from the page's Nova disciplina, drops every tower read of the project, one still on its way included, so any floor or tower shown afterward waits for a new one.
- **A read that has landed is dropped as soon as the dialog closes**, so the next batch never shows a state older than the one on screen. A read still on its way keeps running after the dialog closes and the batch opened again waits for it, unless a discipline created meanwhile dropped it.

## Considered Options

- **Every discipline opens on "Mantém", with "Liga" and "Desliga" beside it**: the effect is explicit without reading anything, and every row carries a new three-way control and never shows what the locations have.
- **The boxes stay as they were, and only a touched box is named**: the smallest change, and a ticked box can still lie about the locations, so turning a discipline back on means unticking and ticking it again.
