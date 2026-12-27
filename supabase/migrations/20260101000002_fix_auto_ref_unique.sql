-- CodeBuddy: make the automatic-submission dedupe index usable by PostgREST upsert.
-- The previous partial unique index cannot be targeted by `onConflict: "user_id,source,external_ref"`
-- without an ON CONFLICT WHERE predicate, which PostgREST cannot express.
-- A plain unique index on (user_id, source, external_ref) still allows unlimited manual rows
-- because their external_ref is NULL (NULLs are distinct in PostgreSQL unique indexes).

drop index if exists public.coding_activities_auto_external_ref_unique;

create unique index if not exists coding_activities_auto_external_ref_unique
  on public.coding_activities (user_id, source, external_ref);
