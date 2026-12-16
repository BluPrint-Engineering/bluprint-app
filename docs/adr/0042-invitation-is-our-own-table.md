# Invitations use our own table, not Better Auth's plugin

An invitation links a person to the organization **and** to several of its projects in one step, each project with its own effective role and the person who put it on the invitation, which the Better Auth plugin's table does not model. `invitation` holds the organization, the email, the default role and the link; `invitation_project` holds one row per project, with its `role` and its `invited_by`. A project whose row has `cancelled_at` set has left the invitation. An invitation with no project is valid only when an admin sent it that way, marked `standalone`.

There is at most one pending invitation per email in each organization, held by a partial unique index; `invited_by` on the invitation names who created it or last joined projects onto it. The link is stored only as its SHA-256 hash, is single-use and expires in 7 days; resending issues a new link for 7 more days.

Requirements: RF-127, RF-129, RF-133

## Considered Options

- **One nullable `project_id` and `project_role` on the invitation**, the first design: a person invited to three projects would get three invitations, three emails and three links.
