# BluPrint

Construction-site management: engineers record site issues as pins over floor plans, grouped by unit and by discipline, and export reports for the people who execute the work. Each term below is the canonical English name used in code, issues and docs, followed by the pt-BR word used in `docs/requisitos.md` and in the interface.

## Language

### Accounts and roles

**Organization** (pt-BR: *organização*, *construtora*):
The construction company that buys licenses. Ex.: Melnick.
_Avoid_: company, builder, tenant

**License** (pt-BR: *licença*):
A purchase of a number of units by the organization, owned by the organization and never by a person.

**Contracted units** (pt-BR: *unidades contratadas*):
The sum of the organization's licenses.

**Reservation** (pt-BR: *reserva*):
The units one project may use, set by the admin. Reservations together never exceed the contracted units.
_Avoid_: limit, quota, ceiling

**Free units** (pt-BR: *unidades livres*):
Contracted units not reserved by any project; what the admin has to start a new project.
_Avoid_: balance, credits

**Used units** (pt-BR: *unidades usadas*):
What a project has taken from its reservation: one per existing unit and per existing common area, plus those that held content and were removed.

**Project** (pt-BR: *obra*, *projeto*):
One construction development. It is created with a reservation. Ex.: Casa Moinhos.
_Avoid_: site, work, construction

**Project status** (pt-BR: *status da obra*):
Either *active* (*em andamento*) or *delivered* (*entregue*). An admin or a manager delivers a project, and delivery is final: a delivered project accepts no change, its name included, and only BluPrint support reopens one delivered by mistake; reports export in either status.
_Avoid_: archived, finished, closed

**Project configuration** (pt-BR: *configuração da obra*):
What sets a project up for work to be recorded in it: its name, status, structure, project memberships, disciplines and contractors. The admin and everyone on the project edit it, each within their role; whatever already holds content is archived, never deleted.
_Avoid_: settings, setup

**Last activity** (pt-BR: *última atividade*):
When anyone last changed a project's operational content: pins, photos, plans or structure. Reading and exporting are not activity.

**My recent use** (pt-BR: *meu uso recente*):
When a person last entered a project or changed it. Per person and per project. Opening the project list does not count. Another person's change does not move it.
_Avoid_: histórico, atividade recente

**Organization membership** (pt-BR: *vínculo com a organização*; table `member`):
A person's link to an organization; holds their default role. A person has at most one, and joins only projects of that organization.
_Avoid_: vínculo

**Project membership** (pt-BR: *vínculo com a obra*; table `project_member`):
A person's link to a project; holds their effective role.
_Avoid_: vínculo, assignment

**Invitation** (pt-BR: *convite*):
The only way a person gets an account or joins an organization. Names the organization and a default role, and the projects the person joins, each with its own effective role; an admin may send one with no project.
_Avoid_: sign-up, registration

**Default role** (pt-BR: *papel padrão*):
The role on the organization membership. It only suggests a role in the interface and never authorizes anything.

**Effective role** (pt-BR: *papel efetivo*):
The role on a project membership, and the only role that authorizes. Either `manager` or `assistant`.

**Platform admin** (pt-BR: *super admin*; column `is_platform_admin`):
BluPrint staff. Sees organization and license metadata only, never project content, and is a member of no organization.
_Avoid_: super admin, superuser

**Admin** (pt-BR: *admin da construtora*, *gerente geral*):
The top role of an organization. Sees every project in it and edits any project's configuration, but never records pins or changes pin and unit statuses: on that work it reads and exports only.
_Avoid_: general manager, owner

**Manager** (pt-BR: *gerente de obra*):
The engineer responsible for a project; sees only the projects they are a member of.
_Avoid_: project manager, engineer

**Assistant** (pt-BR: *assistente de obra*):
An engineering assistant who records pins in the field; sees only the projects they are a member of.

**Worker** (pt-BR: *obreiro*):
The person who executes the work. Has no account and receives the report only.
_Avoid_: crew member, laborer

**Contractor** (pt-BR: *empresa executora*, *empreiteira*):
The company that executes work in one or more disciplines of a project. Ex.: Hellers, Wack. It can be deactivated: it leaves the choice for new pins and keeps the ones it has.
_Avoid_: vendor, subcontractor

### Site structure

**Location** (pt-BR: *local*):
Any node of a project's physical tree: a tower, a floor, a unit or a common area.
_Avoid_: space, place

**Tower** (pt-BR: *torre*):
One building of a project; holds floors and common areas. A project with a single tower never shows it.
_Avoid_: building, block, bloco

**Floor** (pt-BR: *andar*):
One level of a tower, such as Térreo, 9º andar or Cobertura; holds units and common areas, in a stored order.
_Avoid_: level, story, pavimento

**Unit** (pt-BR: *unidade*):
An apartment or office; always hangs on a floor. Has a status and a sale status.
_Avoid_: apartment

**Stack** (pt-BR: *final*):
The units at the same position on the floors of one floor range of a tower, named by the last two digits of their number (final 01). A tower may have different stacks on different ranges.
_Avoid_: column, line

**Floor range** (pt-BR: *faixa*):
A run of numbered floors of one tower that share the same stacks, or that have no units. It exists only in the structure draft: after creation there are floors and units, not ranges.
_Avoid_: band, block, interval

**Assignment rule** (pt-BR: *regra*):
In the structure draft, what gives a typology to the units of chosen towers, stacks and floors. Two rules never reach the same unit.
_Avoid_: mapping, filter

**Structure draft** (pt-BR: *rascunho*):
What a person typed in the structure wizard and has not created yet, kept in their browser for one project and one flow (setting up, or adding floors to one tower).
_Avoid_: template, saved structure

**Common area** (pt-BR: *área comum*):
A shared location with no unit number or status, such as a hall, garage, party room or façade. It uses one unit of the reservation and is not a unit.

**Room** (pt-BR: *cômodo*):
A room inside a unit or common area, used as the place of a pin. Not a location.

**Typology** (pt-BR: *tipologia*):
A named list of rooms shared by units built alike, or by common areas built alike; a typology serves one of the two, never both. A location follows its typology, so a change to the typology reaches every location of it, and may still add or drop rooms of its own.
_Avoid_: unit type, template, apartamento tipo, planta tipo

**Location content** (pt-BR: *conteúdo*):
What field work has recorded on a location or anywhere below it: pins, plans and filled-in unit data. Structure, rooms and typologies are not content.

**Archived** (pt-BR: *arquivado*):
A location with content that was removed: it leaves navigation, counts and reports, keeps everything it holds and can be restored. A location without content is deleted instead.
_Avoid_: deleted, hidden, inactive

### Plans and pins

**Discipline** (pt-BR: *disciplina*):
A trade whose issues are tracked separately, such as plumbing or electrical. It belongs to the project, and each location says whether it applies there.

**General** (pt-BR: *Geral*):
The discipline whose plan accepts pins of every discipline. No pin is ever recorded as General, and it applies at every location.
_Avoid_: architectural, arquitetônica

**Plan** (pt-BR: *planta*):
A floor-plan image uploaded for one location and one discipline.
_Avoid_: blueprint, drawing, floor plan

**Previous revision** (pt-BR: *revisão anterior*):
A plan that a newer plan of the same location and discipline replaced; it keeps its pins. The one in force is the **current plan** (pt-BR: *planta atual*), one per location and discipline. In code, a superseded plan.
_Avoid_: old version, archived plan

**Pin** (pt-BR: *pin*, *pendência*):
One site issue, placed at a point on a plan, with its discipline, room, contractor and photos.
_Avoid_: issue, marker, pendency

**Report** (pt-BR: *relatório*):
A PDF of pins for a scope, generated on demand and handed to workers.
