import { useCallback, useEffect, useRef } from "react";
import { useMessages } from "../common/withMessages";
import { isPostCollaborationAvailable } from "@/lib/editor/postCollaboration";
import type { EditablePost, PostSubmitMeta } from "@/lib/collections/posts/helpers";
import type { TypedReactFormApi } from "../tanstack-form-components/BaseAppForm";
import type { useMutation } from "@apollo/client/react";

type PostFormValues = EditablePost & { title: string };
type UpdatePostMutateFn = useMutation.MutationFunction<
  updatePostPostFormMutation,
  updatePostPostFormMutationVariables
>;

/** How long typing must pause before a draft's body is saved. */
const SAVE_AFTER_IDLE_MS = 10_000;

function normalizeContents(original: NonNullable<PostFormValues["contents"]>["originalContents"] | undefined) {
  return original ? { type: original.type, data: original.data ?? "" } : null;
}

/**
 * Saves a draft's body to the server shortly after the author stops typing.
 * With a collaboration server the body syncs through it instead, so this only
 * runs without one. Published posts are left alone: their edits go live only
 * when the author clicks Publish changes.
 */
export function useAutoSaveDraftContents(
  form: TypedReactFormApi<PostFormValues, PostSubmitMeta>,
  postId: string | undefined,
  mutate: UpdatePostMutateFn,
) {
  const { flash } = useMessages();
  const lastSaved = useRef<{ postId: string; contents: ReturnType<typeof normalizeContents> } | null>(null);
  const inFlight = useRef(new Map<string, Promise<void>>());

  const awaitPendingDraftSave = useCallback(async () => {
    if (postId) await inFlight.current.get(postId);
  }, [postId]);

  const markDraftContentsSaved = useCallback((original: Parameters<typeof normalizeContents>[0]) => {
    if (lastSaved.current && lastSaved.current.postId === postId) {
      lastSaved.current.contents = normalizeContents(original);
    }
  }, [postId]);

  useEffect(() => {
    if (!postId || isPostCollaborationAvailable()) return;
    if (lastSaved.current?.postId !== postId) {
      const initialValues = form.options.defaultValues ?? form.state.values;
      lastSaved.current = {
        postId,
        contents: initialValues._id === postId ? normalizeContents(initialValues.contents?.originalContents) : null,
      };
    }
    const saved = lastSaved.current;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // TanStack keeps isSubmitting true through validation, editor callbacks,
    // and the manual mutation. Only the already-started write should drain.
    const canSave = () => active && form.state.values._id === postId
      && form.state.values.draft && !form.state.isSubmitting;
    const getChangedContents = () => {
      const contents = normalizeContents(form.state.values.contents?.originalContents);
      return contents && (contents.type !== saved.contents?.type || contents.data !== saved.contents.data)
        ? contents : null;
    };

    const save = async () => {
      timer = null;
      if (!canSave()) return;
      const previous = inFlight.current.get(postId);
      if (previous) await previous;
      // Another edit may have restarted the timer while this save was queued.
      if (!canSave() || timer || inFlight.current.has(postId)) return;
      const contents = getChangedContents();
      if (!contents) return;

      const write = Promise.resolve().then(async () => {
        try {
          const { data } = await mutate({
            variables: {
              selector: { _id: postId },
              data: { contents: { originalContents: contents } },
            },
          });
          if (!data?.updatePost?.data) throw new Error("Failed to save draft");
          saved.contents = contents;
        } catch {
          flash({ messageString: "Couldn't save your draft. Use Save Draft before leaving.", type: "error" });
        } finally {
          inFlight.current.delete(postId);
        }
      });
      inFlight.current.set(postId, write);
    };

    const unsubscribe = form.store.subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (canSave() && (inFlight.current.has(postId) || getChangedContents())) {
        timer = setTimeout(() => void save(), SAVE_AFTER_IDLE_MS);
      }
    });

    const onHide = () => {
      if (document.visibilityState === "hidden" && timer) {
        clearTimeout(timer);
        void save();
      }
    };
    document.addEventListener("visibilitychange", onHide);

    return () => {
      active = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", onHide);
      if (timer) clearTimeout(timer);
    };
  }, [form, postId, mutate, flash]);

  return { awaitPendingDraftSave, markDraftContentsSaved };
}
