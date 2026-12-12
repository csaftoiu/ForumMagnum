-- Run once as the administrator of the isolated Cloudflare database.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
    IF current_database() <> 'osai_cloudflare' THEN
        RAISE EXCEPTION 'This migration belongs on osai_cloudflare only';
    END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS osai_sync;
CREATE TABLE IF NOT EXISTS osai_sync.owned (
    collection text NOT NULL CHECK (collection IN ('Users','Posts','Comments','Tags','Revisions')),
    id varchar(27) NOT NULL,
    state jsonb NOT NULL,
    PRIMARY KEY (collection, id)
);

GRANT USAGE ON SCHEMA public, osai_sync TO osai_cf_import;
GRANT SELECT, INSERT ON osai_sync.owned TO osai_cf_import;
GRANT UPDATE (state) ON osai_sync.owned TO osai_cf_import;

GRANT SELECT (_id, slug, "displayName", noindex) ON public."Users" TO osai_cf_import;
GRANT INSERT (_id, slug, "displayName", noindex, "abTestKey", username) ON public."Users" TO osai_cf_import;
GRANT UPDATE (slug, "displayName", noindex) ON public."Users" TO osai_cf_import;

GRANT SELECT (_id, slug, title, "userId", "postedAt", "createdAt", status, "isFuture",
    "canonicalSource", contents_latest, shortform, "frontpageDate",
    "commentCount", "topLevelCommentCount", "lastCommentedAt")
    ON public."Posts" TO osai_cf_import;
GRANT INSERT (_id, slug, title, "userId", "postedAt", "createdAt", status, "isFuture", "maxBaseScore",
    "canonicalSource", contents_latest, shortform, "frontpageDate", "lastCommentedAt", "baseScore", score)
    ON public."Posts" TO osai_cf_import;
GRANT UPDATE (slug, title, "userId", "postedAt", "createdAt", status, "isFuture",
    "canonicalSource", contents_latest, shortform, "frontpageDate",
    "commentCount", "topLevelCommentCount", "lastCommentedAt")
    ON public."Posts" TO osai_cf_import;

GRANT SELECT (_id, "postId", "parentCommentId", "topLevelCommentId", "userId", "postedAt", "createdAt",
    contents_latest, shortform, "directChildrenCount", "descendentCount", "lastSubthreadActivity")
    ON public."Comments" TO osai_cf_import;
GRANT INSERT (_id, "postId", "parentCommentId", "topLevelCommentId", "userId", "postedAt", "createdAt",
    contents_latest, shortform, "baseScore", score) ON public."Comments" TO osai_cf_import;
GRANT UPDATE ("postId", "parentCommentId", "topLevelCommentId", "userId", "postedAt", "createdAt",
    contents_latest, shortform, "directChildrenCount", "descendentCount", "lastSubthreadActivity")
    ON public."Comments" TO osai_cf_import;

GRANT SELECT (_id, slug, name, "wikiOnly", "needsReview", description_latest) ON public."Tags" TO osai_cf_import;
GRANT INSERT (_id, slug, name, "wikiOnly", "needsReview", description_latest) ON public."Tags" TO osai_cf_import;
GRANT UPDATE (slug, name, "wikiOnly", "needsReview", description_latest) ON public."Tags" TO osai_cf_import;

GRANT SELECT (_id, "documentId", "collectionName", "fieldName", "createdAt", "editedAt", version,
    "updateType", "userId", draft, "originalContents", html, "wordCount", "changeMetrics")
    ON public."Revisions" TO osai_cf_import;
GRANT INSERT (_id, "documentId", "collectionName", "fieldName", "createdAt", "editedAt", version,
    "updateType", "userId", draft, "originalContents", html, "wordCount", "changeMetrics")
    ON public."Revisions" TO osai_cf_import;
GRANT UPDATE ("documentId", "collectionName", "fieldName", "createdAt", "editedAt", version,
    "updateType", "userId", draft, "originalContents", html, "wordCount", "changeMetrics")
    ON public."Revisions" TO osai_cf_import;
COMMIT;
