# A new plan never replaces the old one

A pin's coordinates only make sense on the image it was created on; reusing pins on a new plan would move issues without anyone noticing. A new plan for a location and discipline that already have one becomes the **current** plan, and the old one stays as a **previous revision** with all its pins, never deleted or merged. Only the project manager deletes a plan, not even the admin (#476); saving and renaming are open to the project's manager and assistant and to the admin.

## Consequences

- `plan.superseded_at` records when a plan became a previous revision; it is null on the current one.
- The unique on `plan (location_id, discipline_id)` is **partial**, over current plans only (`superseded_at is null`): one current plan per location and discipline, any number of previous revisions.
- Saving the file a location's current plan already uses is skipped, so a retried request never turns a plan into its own previous revision. A file that only a previous revision used, or that another location uses, is saved as a new current plan.

Requirements: RF-412, RF-116
