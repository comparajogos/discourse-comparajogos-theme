# Compara Jogos Discourse theme

The full Discourse theme for the Compara Jogos community. It maps the React
client's design tokens onto Discourse's public custom properties and depends on
no theme components.

The theme intentionally keeps its CSS surface small. Discourse core owns the
composer, topic posts, form controls, menus, and responsive behavior. The
theme owns product-level color tokens, the shared frame, the header, the
sidebar's row geometry, the page panels, and the discovery feed row.

## Install

In Discourse, open **Admin → Customize → Themes → Install → From a git
repository** and use:

```text
https://github.com/comparajogos/discourse-comparajogos-theme
```

Select **Compara Jogos Light** as the default color scheme and associate
**Compara Jogos Dark** as its dark-mode scheme. In site typography settings,
use **Inter** for base and heading fonts to match the React client exactly.
The theme defaults **Search experience** to **Search field in site header** and
turns the **welcome banner** off, so the header carries the same permanent search
field the React client does — core hides that field while the banner's own search
is on screen, and the catalog has no banner to defer to. Both are themeable site
settings, so they are first-run defaults only: if the setting already has a value
on the site, the theme leaves it alone and admin stays the source of truth.

Optional Compara Jogos components are deliberately not bundled into the base;
validate the base first, then enable the remaining production component set one
at a time.

Enable the category rail skeleton only when the Category Carousel is installed.

The theme owns the mobile tab bar. Set `product_url` to the catalog origin and
enable `show_mobile_tab_bar`. The forum and Chat links use Discourse's mount
point. Members open their own lists and guests open public lists.

The Meu Comércio menu and the pending counters come from the catalog's
`/api/forum-header`, read with the member's catalog session. They need the
forum and catalog to share an origin; elsewhere Meu Comércio is a plain link
and no counter shows. Deploy the client first.

For the two-row mobile layout, enable the Discourse upcoming change
`mobile_footer_navigation` and set `mobile_footer_navigation_tabs` to
`main|chat`. This keeps other plugin destinations in the menu. The theme
mounts its links alongside core’s views using `mobileTabBar.viewsSlot`.
Core handles Back, section history, filters, Menu and Create. Turning off the
experiment restores the standalone bar and Chat’s separate footer.

When upgrading, update the theme first and then detach the standalone
Discourse Tab Bar component from this theme. The built-in bar hides the old
one during the transition. The built-in bar ignores the old tab strings and
icon settings. To roll back, reattach the old component before reverting the theme.

The theme styles the existing `.cj-header-nav` integration when present. The
underlying Discourse header and navigation still work without it.

Desktop navigation lives in the header. On mobile, the header keeps the market
link and the bottom bar handles the other destinations. The topic feed row
requires Discourse 3.6.0.beta1 or newer for its ui-kit imports.

**Uninstall `discourse-tag-game-card`.** Its mention card now ships here; with
both installed a `#tag` mention opens two cards.

**Uninstall `comparajogos-user-list-links`.** Its profile integration now ships
here; with both installed the same catalog activity appears twice.

## Review categories

The `review_categories` setting (default: category 24) also hides the AI retry
button from post menus in those categories. Workflow-generated replies there
should not be regenerated through the regular AI conversation action. This is
a theme-only visibility rule; it does not change server permissions.

## Game cards

On this forum a board game _is_ a tag: the tag name is the catalog's product
slug and the tag description is the game's proper name. The theme reads the
catalog's public GraphQL API and shows that game in three places:

- **the tag's topic list** — a card above the list (`game_card_tag_page`);
- **a topic** — a scrollable strip of the games it is filed under, above the
  posts (`game_card_topic_rail`);
- **a `#tag` mention** in a post or chat message — the same card, on tap
  (`game_card_mentions`).

Nothing renders until the catalog answers, and nothing renders for a tag the
catalog does not know as a game. Tags listed in `game_card_ignored_tags` are
never looked up at all; every other tag is looked up once per session and the
answer — game or not — is remembered, so a marker tag costs one request per
visitor. A mention keeps its `href` throughout: unrecognised tags navigate to
the tag page exactly as core renders them, and ctrl/cmd-click still opens a new
tab on a recognised one.

A game renamed in the catalog keeps working. When a tag's slug no longer matches
a product, the theme follows the catalog's own `permalink` table — the same
redirect the client's `/item/<slug>` page uses — and links to the slug it
resolves to.

The API is queried anonymously with `fetch`, never `discourse/lib/ajax`: `ajax`
would fetch a CSRF token and add `X-CSRF-Token` and `Discourse-Script` to a
cross-origin POST, buying a preflight and a wasted round trip for headers the
catalog neither needs nor accepts. Because Pretender patches XMLHttpRequest and
never sees `fetch`, the theme's tests stub `window.fetch` instead.

## Profile bridge

The forum profile surfaces the same member's public Compara Jogos activity:
plays, collection and list totals, active offers, and auctions. These are quiet
facts inside the native identity header—not a separate profile or product
switch. The user card may also show two named-list shortcuts. Both surfaces
share a session cache and render nothing when the catalog has no public activity
or is unavailable. Disable these facts with `profile_bridge`.

`unified_profile_shell` keeps native member entry points on Discourse Activity,
repoints the visible Summary item directly to the React profile, and adds only
the missing Plays, Lists, and Offers destinations. It keeps Discourse's
permission-aware Activity, Badges, and private tabs without a duplicate
Summary. Bare and legacy HTML Summary routes resolve client-side to Activity;
JSON summary endpoints are unchanged. The setting is off by default and must
only be enabled after the matching client-side shell is deployed.

## Development

```sh
pnpm install
pnpm check:colors
pnpm check:splash
pnpm format:check
pnpm lint:hbs
pnpm lint:styles
pnpm lint:js
```

Use the official `discourse_theme` CLI to sync to a development forum or Theme
Creator. Validate both color schemes in Discourse's Styleguide, then cover at
least `/latest`, `/categories`, one topic, composer, search, user profile,
chat, and the mobile sidebar.

QUnit covers component behavior. Geometry and scheme checks live in
`spec/system/theme_followups_spec.rb`, because core's QUnit runner omits theme
stylesheets. Run that spec from a local Discourse checkout with `bundle exec
rspec /path/to/this/theme/spec/system/theme_followups_spec.rb`; it imports the
theme into the test database and uses the real compiled CSS.

Review reply labels (topics in `review_categories`) live in `locales/` and use
native composer/footer actions. Editing, private messages and special composer
labels retain core's wording. The optional ratings-plugin tip uses the plugin's
native markup, styling, and dismissal behavior.

### Colors

`design/colors.json` is the color contract. Edit it, then run:

```sh
pnpm sync:colors
```

The script updates Discourse's light and dark schemes, the loaded theme tokens,
and the inline first-paint shell. Generated values stay committed because a
remote Discourse theme installation does not run repository build scripts. CI
rejects changes when any generated color surface is stale.

## Design contract

- Keep native Discourse semantics and behavior.
- Extend `--cj-*` tokens before adding isolated values.
- Use logical properties for direction-safe spacing.
- Preserve visible focus and reduced-motion handling.
- Keep composer sizing and behavior in core. The desktop previewless composer
  needs only a frame-alignment exception: preserve both inline anchors and
  `width: auto` so it stretches up to core’s maximum width.
- Test production theme components one at a time after the base passes.

### Token over selector

**Where core exposes a `--d-*` property for something, set the property — never
a rule on the component's class.** Core reaches the same element from several
selectors of different lengths, and a class rule of ours only ever outweighs the
shortest of them. `.btn-primary { background: … }` styled every plain button and
left `#create-topic` painting itself from `--d-button-primary-bg-color`, so the
composer's split button kept the raw accent while everything else moved. Setting
the token instead reaches every path core paints through, inherits into nested
components, and needs no specificity arithmetic.

When there is no token, match core's selector length rather than escalating past
it — the theme's stylesheet loads after core's, so equal specificity wins. Check
which rule actually applies before assuming the value took effect: a token that
resolves correctly on the element proves nothing about which declaration painted
it. `!important` is a last resort for the two cases where core's CSS ships later
in document order than the theme's (see `_splash.scss`).

### One concern per file

`common/common.scss` is the manifest. A file is named for the surface it styles,
so an override can be retired without reading the whole stylesheet, and dead
rules stay visible — a stale block whose component was removed months earlier sat
unnoticed in a 790-line `styles.scss` while silently breaking two other rules.
`styles.scss` is page-level base only; anything with a home goes in its partial,
including that surface's own media queries.

## Creator channels

Groups with the plugin's `is_channel: true` marker open with their description,
image and publications. The Team tab (`?channel_team=true`) keeps the native
membership UI; management remains a Discourse page. Publications are core's topic
list over `/topics/groups/:name.json` with `listContext: "channel"`, ordered by
creation, with core infinite loading. They reflect current membership, including
existing topics, and retain core visibility checks. The theme does not persist topic
attribution.

The `topic-list-columns` transformer picks the feed row variant from the list
context. Channel lists render cards — thumbnail (or, for text posts, an excerpt tile),
title and date — in a three-column grid on desktop, two on tablet and compact rows on mobile.
Lists for the tags in `media_list_tags` (read through `service:discovery`) show the
thumbnail beside the title and excerpt. Rows that show an excerpt lead with the
title; compact rows keep the byline first. Zero counts are left out of the stats.
The cards are a feed variant: with `topic_list_feed` off, channels fall back to core's
topic table.

Feed bylines show the author's image flair, when set, in place of their avatar.

Profiles, user cards and topic opening posts link to the author's visible channel
groups. Membership comes from the secured user endpoint and is cached for one minute.
Replies and private messages do not show the channel block. Multiple channel
memberships are shown without choosing an arbitrary attribution.

Topic opening posts show a channel banner with a link to its page. Profiles and
user cards keep the compact attribution.

`/g?is_channel=true` reuses the group directory with channel-only search and native
pagination. It requires the creator-channels plugin's server-side filter; group
visibility rules still apply. The directory links to the existing channel creation
workflow. Ordinary `/g` retains the full group directory, with navigation between
both views. Channel pages link back to the channel directory.

### Member map

The member directory at `/f/locations/users_map` uses the Locations plugin for
the user list, search, avatar links, coordinate handling and profile editing.
The theme listens for the plugin's lazy Leaflet load. Only maps inside
`.users-map-container` receive the shared style and more compact clusters.
It defers the native tile layer while the vector renderer starts. If WebGL
is unavailable, startup fails, or the map takes longer than three seconds to
load, it uses the original raster layer. The catalog
build serves `/vendor/forum-map-v1.js` from the same origin. Publish that file
before enabling the theme. For a breaking renderer change, publish a new URL
before changing the theme.

The directory endpoint returns a reduced marker. Never write that marker back
to a profile. The native preferences form reads the complete `geo_location`
object, including its display address, country code, administrative fields,
type and bounding box. On an unrelated API edit, omit the field. For a new
selection send the complete geocoder result as the JSON string in
`custom_fields.geo_location`. Only an explicit clear sends an empty string.
The map location is public separately from the profile visibility setting.
The home and trade cache additionally exclude hidden profiles.

Verify both schemes, mobile, searches by name and username, clearing search,
and navigation away and back. The directory should have one vector canvas
after re-entry. Blocking the renderer should leave the native map usable.
