import { click, currentURL, fillIn, visit, waitFor } from "@ember/test-helpers";
import { test } from "qunit";
import sinon from "sinon";
import { cloneJSON } from "discourse/lib/object";
import topicFixtures from "discourse/tests/fixtures/topic";
import { acceptance } from "discourse/tests/helpers/qunit-helpers";
import { stubNonChannelAuthors } from "../helpers/channel-fixtures";

/*
 * The game cards read a third-party GraphQL API with `fetch`, which Pretender
 * does not intercept — it patches XMLHttpRequest only. Stubbing `window.fetch`
 * covers that gap and exercises the service's own request building (URL, method,
 * body) rather than mocking it away. Anything that is not the catalog falls
 * through to the real `fetch`, so an unrelated request in the app is unaffected.
 *
 * `sinon.restore()` runs in Discourse's own test teardown.
 */
function stubCatalog(games, { renames = {} } = {}) {
  const original = window.fetch;
  const calls = [];

  sinon.stub(window, "fetch").callsFake((url, options) => {
    if (typeof url !== "string" || !url.includes("/v1/graphql")) {
      return original.call(window, url, options);
    }

    const { query, variables } = JSON.parse(options.body);
    calls.push({ query, variables });

    const data = query.includes("permalink")
      ? {
          permalink: variables.paths
            .filter((path) => renames[path])
            .map((path) => ({
              path,
              product: { slug: renames[path] },
            })),
        }
      : {
          product_price: variables.slugs
            .filter((slug) => games[slug])
            .map((slug) => games[slug])
            .slice(0, 30),
        };

    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ data }),
    });
  });

  return calls;
}

function priceRow(product, prices = {}) {
  return {
    min_price_new: null,
    min_price_used: null,
    new_count: 0,
    used_count: 0,
    available: false,
    ...prices,
    product,
  };
}

/* Shapes lifted from live responses, including the unrounded BGG figures the
 * card has to format. */
const BRASS = priceRow(
  {
    slug: "brass-birmingham",
    name: "Brass: Birmingham",
    year: 2025,
    type: "game",
    playing_time: 120,
    min_playtime: 60,
    max_playtime: 120,
    min_players: 2,
    max_players: 4,
    thumbnail_url: "/images/brass.jpg",
    bgg_rating: 8.5943,
    bgg_ranking: 1,
    bgg_weight: 3.9081,
    recommended_players: ["2", "3", "4"],
    best_players: ["3", "4"],
    publisher: { name: "Roxley" },
  },
  {
    min_price_new: 743.91,
    min_price_used: 679,
    new_count: 6,
    used_count: 1,
    available: true,
  }
);

const GI_JOE = priceRow({
  slug: "gi-joe-mission-critical",
  name: "G.I. JOE Mission Critical",
  year: 2022,
  type: "game",
  playing_time: 75,
  min_playtime: 50,
  max_playtime: 75,
  min_players: 1,
  max_players: 5,
  thumbnail_url: "/images/gijoe.jpg",
  bgg_rating: 7.49756,
  bgg_ranking: 9172,
  bgg_weight: 2.2222,
  recommended_players: ["1", "3", "4", "5"],
  best_players: ["1"],
  publisher: { name: "Renegade Game Studios" },
});

function tagList(id, name, description) {
  return {
    users: [],
    primary_groups: [],
    topic_list: {
      can_create_topic: false,
      draft_key: "new_topic",
      topics: [],
      tags: [{ id, name, slug: name, description, topic_count: 1 }],
    },
  };
}

const LOADABLE_COVER =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function mention(slug, label) {
  return `<a class="hashtag-cooked" href="/tag/${slug}" data-type="tag" data-slug="${slug}"><span class="hashtag-icon-placeholder"></span><span>${label}</span></a>`;
}

function topicWithGameTags() {
  const topic = cloneJSON(topicFixtures["/t/280/1.json"]);

  topic.tags = [
    { id: 7, name: "gi-joe-mission-critical" },
    { id: 8, name: "video" },
  ];
  topic.tags_descriptions = {
    "gi-joe-mission-critical": "G.I. JOE Mission Critical",
    video: "Videos",
  };
  topic.post_stream.posts[0].cooked =
    `<p>Comparing ${mention("gi-joe-mission-critical", "gi-joe")} against the ` +
    `${mention("video", "video")} marker.</p>`;

  return topic;
}

acceptance("Compara Jogos game card - tag page", function (needs) {
  needs.settings({ tagging_enabled: true });

  needs.pretender((server, helper) => {
    stubNonChannelAuthors(server, helper);
    server.get("/tag/7/l/latest.json", () =>
      helper.response(tagList(7, "brass-birmingham", "Brass: Birmingham"))
    );
    server.get("/tag/8/l/latest.json", () =>
      helper.response(tagList(8, "video", "Videos"))
    );
    server.get("/tag/9/l/latest.json", () =>
      helper.response(tagList(9, "brass", "Brass: Birmingham"))
    );
  });

  test("a game tag gets its card above the topic list", async function (assert) {
    stubCatalog({ "brass-birmingham": BRASS });

    await visit("/tag/brass-birmingham/7");

    assert
      .dom(".cj-game-card-panel .cj-game-card__name")
      .hasText("Brass: Birmingham", "the card carries the game's proper name");
    assert
      .dom(".cj-game-card-panel .cj-game-card__name")
      .hasAttribute(
        "href",
        "https://www.comparajogos.com.br/item/brass-birmingham",
        "the name links to the catalog item"
      );
    assert
      .dom(".cj-game-card-panel .cj-game-card__stat")
      .exists(
        { count: 4 },
        "all four figures render when the catalog has them"
      );
    assert
      .dom(".cj-game-card-panel .cj-game-card__price-offer.--new")
      .exists("the cheapest new offer is shown");
    assert
      .dom(".cj-game-card-panel .cj-game-card__player-group.--best")
      .exists({ count: 1 }, "consecutive best counts collapse into one range");
  });

  test("a tag that is not a game is left alone", async function (assert) {
    const calls = stubCatalog({});

    await visit("/tag/video/8");

    assert
      .dom(".cj-game-card-panel")
      .doesNotExist("no card is rendered for a marker tag");
    assert.deepEqual(
      calls,
      [],
      "an ignored tag is never looked up in the catalog"
    );
  });

  test("a renamed game is followed through the catalog's permalinks", async function (assert) {
    const calls = stubCatalog(
      { "brass-birmingham": BRASS },
      { renames: { "/item/brass": "brass-birmingham" } }
    );

    await visit("/tag/brass/9");

    assert
      .dom(".cj-game-card-panel .cj-game-card__name")
      .hasText("Brass: Birmingham", "the card resolves through the old slug");
    assert
      .dom(".cj-game-card-panel .cj-game-card__name")
      .hasAttribute(
        "href",
        "https://www.comparajogos.com.br/item/brass-birmingham",
        "links use the slug the catalog redirected to"
      );
    assert.true(
      calls.some(({ query }) => query.includes("permalink")),
      "the permalink table is consulted only after the direct lookup misses"
    );
  });
});

acceptance("Compara Jogos game card - topic", function (needs) {
  needs.user();
  needs.settings({ rich_editor: true, tagging_enabled: true });

  needs.pretender((server, helper) => {
    stubNonChannelAuthors(server, helper);
    server.get("/t/280.json", () => helper.response(topicWithGameTags()));
    server.get("/t/280/:post_number.json", () =>
      helper.response(topicWithGameTags())
    );

    /* A cooked mention links to `/tag/<slug>`, which core resolves to its
     * canonical `/tag/<slug>/<id>` through `info.json`. The default test stub
     * echoes the slug back as the id, and a non-numeric id sends the route
     * redirecting to itself forever — so this returns a real numeric one, as a
     * forum does. */
    server.get("/tag/video/info.json", () =>
      helper.response({
        tag_info: {
          id: 8,
          name: "video",
          slug: "video",
          topic_count: 1,
          staff: false,
          synonyms: [],
          tag_group_names: [],
          category_ids: [],
        },
        categories: [],
      })
    );
    server.get("/tag/8/l/latest.json", () =>
      helper.response(tagList(8, "video", "Videos"))
    );
    server.get("/tag/8/notifications.json", () =>
      helper.response({
        tag_notification: {
          id: 8,
          name: "video",
          notification_level: 1,
        },
      })
    );
    server.get("/hashtags", () => {
      const tags = [
        {
          type: "tag",
          ref: "gi-joe-mission-critical",
          text: "gi-joe-mission-critical",
          slug: "gi-joe-mission-critical",
          icon: "tag",
          id: 7,
          relative_url: "/tag/gi-joe-mission-critical",
          style_type: "icon",
        },
        {
          type: "tag",
          ref: "video",
          text: "video",
          slug: "video",
          icon: "tag",
          id: 8,
          relative_url: "/tag/video",
          style_type: "icon",
        },
      ];

      return helper.response({
        category: [],
        tag: tags,
        categories: [],
        tags,
      });
    });
  });

  test("the rail lists the topic's games and skips its marker tags", async function (assert) {
    stubCatalog({ "gi-joe-mission-critical": GI_JOE });

    await visit("/t/internationalization-localization/280");

    assert
      .dom(".cj-game-rail .cj-game-mini")
      .exists({ count: 1 }, "one chip per game tag, and none for `video`");
    assert
      .dom(".cj-game-rail .cj-game-mini__name")
      .hasText("G.I. JOE Mission Critical");
    assert
      .dom(".cj-game-rail .cj-game-mini__unavailable")
      .exists("a game nobody is selling says so rather than showing a gap");
  });

  test("a game mention shows the game's cover and name", async function (assert) {
    stubCatalog({
      "gi-joe-mission-critical": {
        ...GI_JOE,
        product: { ...GI_JOE.product, thumbnail_url: LOADABLE_COVER },
      },
    });

    await visit("/t/internationalization-localization/280");
    await waitFor(".cooked .cj-game-mention");

    assert
      .dom(".cooked .cj-game-mention")
      .hasText("G.I. JOE Mission Critical", "the name replaces the slug")
      .hasAria("label", "G.I. JOE Mission Critical")
      .hasAttribute("href", "/tag/gi-joe-mission-critical")
      .hasAttribute(
        "data-slug",
        "gi-joe-mission-critical",
        "quoting and the card still see the tag"
      );
    assert
      .dom(".cooked .cj-game-mention .cj-game-mention__cover")
      .exists({ count: 1 })
      .hasAttribute("alt", "", "the name already says which game it is");
    assert
      .dom(".cooked .cj-game-mention .d-icon")
      .doesNotExist("the cover takes the icon's place");

    assert
      .dom('.cooked .hashtag-cooked[data-slug="video"]')
      .hasText("video", "a tag that is not a game keeps its name")
      .doesNotHaveClass("cj-game-mention");
  });

  test("a cover that fails to load gives the icon back", async function (assert) {
    stubCatalog({
      "gi-joe-mission-critical": {
        ...GI_JOE,
        product: { ...GI_JOE.product, thumbnail_url: "data:image/png,broken" },
      },
    });

    await visit("/t/internationalization-localization/280");
    await waitFor(".cooked .cj-game-mention .d-icon");

    assert.dom(".cooked .cj-game-mention__cover").doesNotExist();
    assert
      .dom(".cooked .cj-game-mention")
      .hasText("G.I. JOE Mission Critical", "the name stays");
  });

  test("more games than one catalog answer holds are all found", async function (assert) {
    const slugs = Array.from({ length: 65 }, (_, index) => `game-${index}`);
    const calls = stubCatalog(
      Object.fromEntries(
        slugs.map((slug) => [slug, priceRow({ slug, name: slug })])
      )
    );

    const games = await this.owner
      .lookup("service:cj-game-catalog")
      .resolve(slugs);

    assert.strictEqual([...games.values()].filter(Boolean).length, 65);
    assert.strictEqual(
      calls.length,
      3,
      "in as few requests as the limit allows"
    );
  });

  test("a failed lookup is not repeated right away", async function (assert) {
    const catalog = this.owner.lookup("service:cj-game-catalog");
    const request = sinon.stub(catalog, "request").rejects(new Error("503"));

    assert.strictEqual(await catalog.resolveOne("brass-birmingham"), null);
    assert.strictEqual(await catalog.resolveOne("brass-birmingham"), null);
    assert.strictEqual(request.callCount, 1);

    request.resolves({ data: { product_price: [BRASS] } });
    const now = Date.now();
    sinon.stub(Date, "now").returns(now + 31_000);

    const game = await catalog.resolveOne("brass-birmingham");
    assert.strictEqual(game?.name, "Brass: Birmingham", "but it is later on");
  });

  test("the preview shows a game as soon as its tag is typed", async function (assert) {
    stubCatalog({ "gi-joe-mission-critical": GI_JOE });

    await visit("/t/internationalization-localization/280");
    await click("#topic-footer-buttons .create");

    if (!document.querySelector("#reply-control.show-preview")) {
      await click("#reply-control .toggle-preview");
    }

    await fillIn(
      "#reply-control .d-editor-input",
      "Previewing #gi-joe-mission-critical and #video"
    );
    await waitFor(".d-editor-preview .cj-game-mention");

    assert
      .dom(".d-editor-preview .cj-game-mention")
      .exists({ count: 1 })
      .hasText("G.I. JOE Mission Critical");
    assert
      .dom('.d-editor-preview .hashtag-cooked[data-slug="video"]')
      .hasText("video");
    assert
      .dom("#reply-control .d-editor-input")
      .hasValue("Previewing #gi-joe-mission-critical and #video");
  });

  test("the rich editor shows the game and saves the tag", async function (assert) {
    stubCatalog({ "gi-joe-mission-critical": GI_JOE });

    await visit("/t/internationalization-localization/280");
    await click("#topic-footer-buttons .create");
    await fillIn(
      "#reply-control .d-editor-input",
      "Comparing #gi-joe-mission-critical with #video"
    );
    await click(".composer-toggle-switch");
    await waitFor(".ProseMirror .cj-game-mention");

    assert
      .dom(".ProseMirror .cj-game-mention")
      .exists({ count: 1 })
      .hasText("G.I. JOE Mission Critical");
    assert
      .dom('.ProseMirror .hashtag-cooked[data-name="video"]')
      .hasText("video");

    await click(".composer-toggle-switch");

    assert
      .dom("#reply-control .d-editor-input")
      .hasValue("Comparing #gi-joe-mission-critical with #video");
  });

  test("tapping a game mention opens its card", async function (assert) {
    stubCatalog({ "gi-joe-mission-critical": GI_JOE });

    await visit("/t/internationalization-localization/280");

    assert
      .dom('.cooked .hashtag-cooked[data-slug="gi-joe-mission-critical"]')
      .hasAttribute(
        "href",
        "/tag/gi-joe-mission-critical",
        "the general handler leaves the cooked link intact"
      );

    await click('.cooked .hashtag-cooked[data-slug="gi-joe-mission-critical"]');
    await waitFor(
      '.fk-d-menu[data-identifier="cj-game-card"] .cj-game-card__name'
    );

    assert
      .dom('.fk-d-menu[data-identifier="cj-game-card"] .cj-game-card__name')
      .hasText("G.I. JOE Mission Critical", "the card opens in place");
    assert
      .dom('.fk-d-menu[data-identifier="cj-game-card"] .cj-game-card__action')
      .exists({ count: 2 }, "the popup offers the catalog and the tag page");
  });

  test("tapping a game mention in the post preview opens its card", async function (assert) {
    stubCatalog({ "gi-joe-mission-critical": GI_JOE });

    await visit("/t/internationalization-localization/280");
    await click("#topic-footer-buttons .create");
    await fillIn(
      "#reply-control .d-editor-input",
      "Previewing #gi-joe-mission-critical"
    );

    if (!document.querySelector("#reply-control.show-preview")) {
      await click("#reply-control .toggle-preview");
    }

    await waitFor(
      '#reply-control .d-editor-preview .hashtag-cooked[data-slug="gi-joe-mission-critical"]'
    );

    await click(
      '#reply-control .d-editor-preview .hashtag-cooked[data-slug="gi-joe-mission-critical"]'
    );
    await waitFor(
      '.fk-d-menu[data-identifier="cj-game-card"] .cj-game-card__name'
    );

    assert
      .dom('.fk-d-menu[data-identifier="cj-game-card"] .cj-game-card__name')
      .hasText(
        "G.I. JOE Mission Critical",
        "the preview uses the same handler"
      );
  });

  test("tapping a game mention in the rich editor opens its card", async function (assert) {
    stubCatalog({ "gi-joe-mission-critical": GI_JOE });

    await visit("/t/internationalization-localization/280");
    await click("#topic-footer-buttons .create");
    await fillIn(
      "#reply-control .d-editor-input",
      "Comparing #gi-joe-mission-critical with #video"
    );
    await click(".composer-toggle-switch");
    await waitFor(
      '.ProseMirror .hashtag-cooked[data-name="gi-joe-mission-critical"][data-processed="true"]'
    );

    await click('.ProseMirror .hashtag-cooked[data-name="video"]');

    assert
      .dom('.fk-d-menu[data-identifier="cj-game-card"]')
      .doesNotExist("a non-game editor mention leaves the editor alone");

    await click(
      '.ProseMirror .hashtag-cooked[data-name="gi-joe-mission-critical"]'
    );
    await waitFor(
      '.fk-d-menu[data-identifier="cj-game-card"] .cj-game-card__name'
    );

    assert
      .dom('.fk-d-menu[data-identifier="cj-game-card"] .cj-game-card__name')
      .hasText("G.I. JOE Mission Critical", "the card opens while composing");
  });

  test("a mention that is not a game keeps its link", async function (assert) {
    stubCatalog({ "gi-joe-mission-critical": GI_JOE });

    await visit("/t/internationalization-localization/280");

    assert
      .dom('.cooked .hashtag-cooked[data-slug="video"]')
      .hasAttribute("href", "/tag/video", "the original tag link is present");

    await click('.cooked .hashtag-cooked[data-slug="video"]');

    assert.strictEqual(
      currentURL(),
      "/tag/video/8",
      "it navigates to the tag as core intends"
    );
    assert
      .dom('.fk-d-menu[data-identifier="cj-game-card"]')
      .doesNotExist("and no card is opened");
  });
});
