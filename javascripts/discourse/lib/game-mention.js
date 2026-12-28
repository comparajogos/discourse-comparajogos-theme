/* Rich-editor hashtag nodes keep the resolved type in their name only when it
 * is needed to disambiguate two results. A plain name is the usual tag case;
 * an explicitly non-tag result must never become a game mention. */
export function tagNameFromHashtag(name) {
  const [tagName, type] = String(name || "").split("::");

  return !type || type === "tag" ? tagName : null;
}

/* Asked of the contents rather than of the link, because core rewrites the
 * contents of a rich-editor hashtag and keeps the link. */
export function showsGame(mention) {
  return Boolean(mention.querySelector(".cj-game-mention__name"));
}

/**
 * Draws a hashtag as the game: its cover in place of the tag icon and its name
 * in place of the slug. The link and its data attributes are untouched, so
 * quoting, saving and the card it opens still see the tag.
 *
 * Core wraps the slug in a span in posts and in the preview, and leaves it as
 * bare text in the rich editor. Either way, what precedes it is the icon.
 */
export function showGame(mention, game) {
  if (showsGame(mention)) {
    return;
  }

  const label = mention.querySelector(
    ":scope > span:not(.hashtag-icon-placeholder)"
  );
  const first = mention.firstElementChild;
  const icon = first === label ? null : first;

  const name = document.createElement("span");
  name.className = "cj-game-mention__name";
  name.textContent = game.name;

  const contents = [name];

  if (game.thumbnailUrl) {
    const cover = document.createElement("img");
    cover.className = "cj-game-mention__cover";
    cover.alt = "";
    cover.decoding = "async";
    cover.draggable = false;
    cover.addEventListener(
      "error",
      () => (icon ? cover.replaceWith(icon) : cover.remove()),
      { once: true }
    );
    cover.src = game.thumbnailUrl;
    contents.unshift(cover);
  } else if (icon) {
    contents.unshift(icon);
  }

  mention.replaceChildren(...contents);
  mention.classList.add("cj-game-mention");

  /* Core labels the link with the slug wherever it is a real link. */
  if (mention.hasAttribute("aria-label")) {
    mention.setAttribute("aria-label", game.name);
  }
}
