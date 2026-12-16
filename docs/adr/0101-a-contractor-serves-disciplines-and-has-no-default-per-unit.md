# A contractor serves disciplines and has no default per unit

Supersedes [0027](0027-contractor-default-per-unit-and-discipline.md). A contractor is registered once per project and lists the disciplines it serves (`contractor_discipline`); the pin picks one of the contractors that serve its discipline. There is no `location_discipline_contractor` table and no default per unit and discipline.

The default per unit meant filling in every unit before a pin could be created with the right company, for a choice the person making the pin can see on the spot. A contractor's disciplines are a short list that rarely changes, so the pin form offers few options without any per-unit set-up. A contractor can be deactivated: it leaves the choice for new pins and keeps the pins it already has, so its history is never rewritten. The `deactivated_at` and `deactivated_by` columns record when and by whom, and reactivating clears both. A contractor is never deleted, because a pin may point at it.

Names are unique per project ignoring accents, case and repeated spaces, by the same rule as disciplines ([0083](0083-room-and-typology-names-ignore-accents.md)).

Requirements: RF-301, RF-302, RF-305, RF-307

## Considered Options

- **Keep the default per unit and discipline** ([0027](0027-contractor-default-per-unit-and-discipline.md)): fills the pin automatically, at the cost of a table to maintain unit by unit before any pin exists.
- **Delete a contractor**: simpler to read, but a pin that points at it would lose the company or block the delete.
