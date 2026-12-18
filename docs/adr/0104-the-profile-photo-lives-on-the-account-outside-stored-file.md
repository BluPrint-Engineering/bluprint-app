# The profile photo lives on the account, outside `stored_file`, with one upload place per person

A profile photo is one square JPEG of 512 px per person, kept in the object storage of [0100](0100-object-storage-r2-direct-upload-and-seaweedfs-emulator.md) under `profile-photos/<photoId>`. `user.image` holds its address, `/api/profile-photos/<photoId>`, and nothing else records the photo: no table, no migration.

The person's device asks `POST /api/me/photo-uploads` for a signed `PUT` link that signs `image/jpeg` and always writes to `uploads/profile-photos/<userId>`, the person's only upload place. A new upload overwrites the earlier one, so an abandoned upload leaves at most one file per person. `PATCH /api/me/profile` with `photo: "uploaded"` copies the upload to a new `profile-photos/<photoId>` (UUID v7), checks the copy (at most 1 MB, JPEG, square, at most 512 px a side), which the client can no longer replace, and saves name and `image` in one Better Auth `updateUser` call, so the session cookies renew in the same answer. Afterwards the API deletes the upload and the previous photo; a failure there only reaches the log, and what is left is one unowned file of at most 1 MB. A new photo has a new id, so no screen shows the old photo from the browser cache. `GET /api/profile-photos/:photoId` redirects to the hour-stable signed read link without reading the database, for anyone signed in who has the address. Deleting the account deletes the photo and the upload inside its transaction ([0103](0103-deleting-an-account-deletes-the-row-and-keeps-the-content-without-an-author.md)).

Requirements: RF-146, RF-148

## Consequences

- The API never carries the bytes, as in [0100](0100-object-storage-r2-direct-upload-and-seaweedfs-emulator.md).
- A photo whose file is gone is a link the storage answers with an error; the screen falls back to the initials.
- A person with two devices saving at once can leave one unowned file; the cost is at most 1 MB.
- Only `ProfileService` writes `user.image`; Better Auth's own `/update-user` route is closed ([0010](0010-self-hosted-better-auth.md)).

## Considered Options

- **A table of its own for profile photos**: lost. It adds a table, a migration and a cleanup job for one value per person that `user.image` already holds.
- **`stored_file` without a project**: lost. The table belongs to a project (visibility, delivery lock, pending cleanup), and a photo has none of those rules; loosening the column would weaken every query that relies on it.
