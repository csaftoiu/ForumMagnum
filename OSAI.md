# OSAI Defense fork

This fork runs the test mirror at https://forum.osaid.io. The original OSAI
Defense Forum runs at https://forum.osaidefense.org. Both are based on
[ForumMagnum](https://github.com/ForumMagnum/ForumMagnum).

## Where the fork differs

- Settings: the mirror uses `packages/lesswrong/server/settings/prodLw.ts`
  with `ENV_NAME=prodLw`. Build with the Forum origin configured via
  `OSAI_FORUM_URL`.
- LessWrong-only pages return 404 through
  `packages/lesswrong/components/layout/LessWrongOnlyLayout.tsx`, wrapped by an
  `app/<route>/layout.tsx` per route. Render `Error404` inside
  `RouteRoot delayedStatusCode`. `notFound()` in a layout leaves the status
  at 200.
- Links: `linkDomains` in `prodLw.ts` uses the configured Forum host for
  on-site previews. The source Forum and LessWrong keep external links.
  `linkPreviewSamples` defines local examples and omits unused preview routes
  on `/debug/linkPreview`.
- Email goes through Resend when `RESEND_API_KEY` is set
  (`packages/lesswrong/server/emails/sendEmail.ts` and
  `packages/lesswrong/server/mailgun/mailgunSend.ts`).
- Post collaboration is off when `HOCUSPOCUS_URL` is unset at build time.
  The post editor is then Lexical without collaboration
  (`packages/lesswrong/lib/editor/postCollaboration.ts`).
- Build and release: see [the Cloudflare deployment guide](osai/cloudflare/README.md).
  Release builds use a clean checkout of fork `origin/main`.

Keep edits to upstream files to one or two lines, and put new code in new
files. That keeps upstream merges small.

## Dependencies

`DEPENDENCIES.md` lists every library, its role, the duplicates and the known
problems. Read it before you change a dependency or bring in code from
another project, such as `OSAIDefense/www`. Update it in the same pull
request as the dependency change.

## Merge upstream

Prepare the merge on a local branch based on fork `origin/main`. Check
deployment settings, shared sign-in, and crawler protections when resolving
conflicts. Run the affected tests before review, and check new database
migrations against the fork's database setup. After approval, fast-forward
fork `main` to the reviewed commit. Deployment is a separate step through
the [Cloudflare deployment guide](osai/cloudflare/README.md).
