\set ON_ERROR_STOP on
\if :{?apply}
\else
    \set apply false
\endif
\if :apply
    BEGIN ISOLATION LEVEL SERIALIZABLE;
\else
    BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
\endif

DO $$
BEGIN
    IF current_database() <> 'forummagnum' OR current_user <> 'forummagnum' THEN
        RAISE EXCEPTION 'Expected the Zapto ForumMagnum database and owner';
    END IF;
END $$;

\if :apply
    -- Block concurrent writes to these tables during collision checks and inserts.
    SET LOCAL lock_timeout = '5s';
    LOCK TABLE public."Users", public."Posts", public."Revisions" IN SHARE ROW EXCLUSIVE MODE;
\endif

SELECT length(set_config('osai_zapto.payload', convert_from(decode(:'payload', 'base64'), 'UTF8'), true)) AS payload_bytes;

DO $$
DECLARE
    payload jsonb := current_setting('osai_zapto.payload')::jsonb;
BEGIN
    IF EXISTS (
        SELECT 1 FROM jsonb_populate_recordset(NULL::public."Users", payload->'authors') incoming
        JOIN public."Users" existing ON existing._id = incoming._id
            OR existing.slug = incoming.slug OR existing.username = incoming.username
    ) THEN
        RAISE EXCEPTION 'Target already contains a matching author ID, slug or username';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_populate_recordset(NULL::public."Posts", payload->'posts') incoming
        JOIN public."Posts" existing ON existing._id = incoming._id
            OR existing.slug = incoming.slug OR existing."canonicalSource" = incoming."canonicalSource"
    ) THEN
        RAISE EXCEPTION 'Target already contains a matching article ID, slug or canonical URL';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_populate_recordset(NULL::public."Revisions", payload->'revisions') incoming
        JOIN public."Revisions" existing ON existing._id = incoming._id
            OR (existing."collectionName" = 'Posts' AND existing."documentId" = incoming."documentId")
    ) THEN
        RAISE EXCEPTION 'Target already contains a matching article revision';
    END IF;
END $$;

SELECT jsonb_array_length(payload->'authors') AS attribution_records,
       jsonb_array_length(payload->'posts') AS articles,
       jsonb_array_length(payload->'revisions') AS revisions
FROM (SELECT current_setting('osai_zapto.payload')::jsonb AS payload) batch;

\if :apply
    INSERT INTO public."Users" (_id, "displayName", "abTestKey", username, slug, noindex)
    SELECT _id, "displayName", "abTestKey", username, slug, noindex
    FROM jsonb_populate_recordset(NULL::public."Users", current_setting('osai_zapto.payload')::jsonb->'authors');

    INSERT INTO public."Posts" (_id, slug, title, "userId", "createdAt", "postedAt", "lastCommentedAt",
        "frontpageDate", "baseScore", "maxBaseScore", score, "canonicalSource", contents_latest, status, "isFuture")
    SELECT _id, slug, title, "userId", "createdAt", "postedAt", "lastCommentedAt",
        "frontpageDate", "baseScore", "maxBaseScore", score, "canonicalSource", contents_latest, status, false
    FROM jsonb_populate_recordset(NULL::public."Posts", current_setting('osai_zapto.payload')::jsonb->'posts');

    INSERT INTO public."Revisions" (_id, "documentId", "collectionName", "fieldName", "createdAt",
        "editedAt", version, "updateType", "userId", draft, html, "originalContents", "wordCount", "changeMetrics")
    SELECT _id, "documentId", "collectionName", "fieldName", "createdAt",
        "editedAt", version, "updateType", "userId", draft, html, "originalContents", "wordCount", "changeMetrics"
    FROM jsonb_populate_recordset(NULL::public."Revisions", current_setting('osai_zapto.payload')::jsonb->'revisions');
\endif
COMMIT;
