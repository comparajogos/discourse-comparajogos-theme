import { apiInitializer } from "discourse/lib/api";
import { showGame, showsGame, tagNameFromHashtag } from "../lib/game-mention";

const TAG_MENTION = 'a.hashtag-cooked[data-type="tag"][data-slug]';

/* Far enough ahead that a mention is usually finished before it is read: a name
 * rarely has the width of its slug, so finishing it on screen moves the text. */
const LOOKAHEAD = "800px 0px";

/* A post is long and does not change, so its mentions are looked up as they
 * approach. One observer for every post, so mentions that come into range
 * together share one catalog request. */
function decoratePosts(api, catalog) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(async ({ isIntersecting, target }) => {
        if (!isIntersecting) {
          return;
        }

        observer.unobserve(target);
        const game = await catalog.resolveOne(target.dataset.slug);

        if (game) {
          showGame(target, game);
        }
      });
    },
    { rootMargin: LOOKAHEAD }
  );

  api.decorateCookedElement(
    (element) => {
      const waiting = [];

      element.querySelectorAll(TAG_MENTION).forEach((mention) => {
        const game = catalog.cached(mention.dataset.slug);

        if (game) {
          showGame(mention, game);
        } else {
          waiting.push(mention);
          observer.observe(mention);
        }
      });

      return () => waiting.forEach((mention) => observer.unobserve(mention));
    },
    { onlyStream: true }
  );
}

/* Core replaces the whole preview on every change, so a known game has to be
 * drawn at once or it would flicker while typing. A tag typed for the first time
 * becomes a link only after the decorators ran, hence the observer; it goes away
 * with the preview element it watches. */
function decoratePreview(api, catalog) {
  function decorate(preview) {
    preview.querySelectorAll(TAG_MENTION).forEach(async (mention) => {
      if (showsGame(mention)) {
        return;
      }

      const slug = mention.dataset.slug;
      const game = catalog.cached(slug) ?? (await catalog.resolveOne(slug));

      if (game) {
        showGame(mention, game);
      }
    });
  }

  api.decorateCookedElement((element) => {
    if (!element.classList.contains("d-editor-preview")) {
      return;
    }

    decorate(element);

    if (element.querySelector(".hashtag-raw")) {
      new MutationObserver(() => decorate(element)).observe(element, {
        childList: true,
        subtree: true,
      });
    }
  });
}

/* The rich editor's document keeps the slug; only what is on screen changes.
 * Core draws a hashtag's icon and text by hand after its own lookup, and
 * ProseMirror draws a bare `#slug` when it restores one, as undo does. Watching
 * the result covers both without depending on when either happens. */
function decorateRichEditor(api, catalog) {
  api.registerRichEditorExtension?.({
    plugins: ({ getContext }) => {
      /* Core marks a tag only through its icon, which a restored hashtag does
       * not have. Kept per editor: a plugin added late, as core does with the
       * ones it loads on demand, recreates every plugin's view. */
      const tags = new Set();

      return {
        view(view) {
          if (getContext().hashtagContext === "chat-composer") {
            return {};
          }

          async function decorate(mention) {
            const { name } = mention.dataset;

            if (mention.querySelector('[class*="hashtag-color--tag-"]')) {
              tags.add(name);
            }

            if (!tags.has(name) || showsGame(mention)) {
              return;
            }

            const slug = tagNameFromHashtag(name);
            const game =
              catalog.cached(slug) ?? (await catalog.resolveOne(slug));

            /* Changing the page under an input method can lose what is being
             * typed; its next change brings this back. */
            if (game && !view.composing && view.dom.contains(mention)) {
              showGame(mention, game);
            }
          }

          function decorateAll() {
            view.dom
              .querySelectorAll("a.hashtag-cooked[data-name]")
              .forEach(decorate);
          }

          const observer = new MutationObserver(decorateAll);
          observer.observe(view.dom, { childList: true, subtree: true });
          decorateAll();

          return { destroy: () => observer.disconnect() };
        },
      };
    },
  });
}

/**
 * Shows a `#game` mention as the game in posts, and in both editors so that
 * writing shows what will be published. The text saved is always `#slug`.
 */
export default apiInitializer((api) => {
  if (!settings.game_mention_covers) {
    return;
  }

  const catalog = api.container.lookup("service:cj-game-catalog");

  decoratePosts(api, catalog);
  decoratePreview(api, catalog);
  decorateRichEditor(api, catalog);
});
