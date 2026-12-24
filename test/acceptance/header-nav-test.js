import {
  click,
  find,
  settled,
  triggerEvent,
  visit,
  waitFor,
} from "@ember/test-helpers";
import { test } from "qunit";
import getURL from "discourse/lib/get-url";
import { acceptance, exists } from "discourse/tests/helpers/qunit-helpers";

acceptance("Compara Jogos header nav", function (needs) {
  needs.settings({ chat_enabled: true });

  test("it renders the cross-product navigation in the header", async function (assert) {
    await visit("/latest");

    assert.true(exists(".d-header .cj-header-nav"));
    assert.true(
      exists('.cj-header-nav .cj-nav-item[data-cj-nav="forum"].active'),
      "the forum link is current while browsing discovery"
    );
  });

  test("guests can browse lists, plays and chat", async function (assert) {
    await visit("/latest");

    assert
      .dom('[data-cj-nav="lists"]')
      .doesNotHaveClass("requires-auth")
      .hasAttribute("href", `${settings.product_url.replace(/\/$/, "")}/lists`);
    assert
      .dom('[data-cj-nav="chat"]')
      .doesNotHaveClass("requires-auth")
      .hasAttribute("href", getURL("/chat"));
    assert
      .dom('[data-cj-nav="plays"]')
      .hasAttribute("href", `${settings.product_url.replace(/\/$/, "")}/plays`);
    assert
      .dom('a[data-cj-nav="market"]')
      .exists("another origin's session cannot fill the menu");
  });
});

const link = (key) => `.cj-header-nav [data-cj-nav="${key}"]`;

acceptance("Compara Jogos header nav - pending item", function () {
  test("a click lights its item before the destination loads", async function (assert) {
    await visit("/latest");
    const stop = (event) => event.preventDefault();
    window.addEventListener("click", stop);
    try {
      await click(link("lists"));
      assert.dom(link("lists")).hasAttribute("aria-current", "page");
      assert.dom(".cj-header-nav [aria-current]").exists({ count: 1 });
      assert
        .dom(`${link("lists")} .cj-icon:last-child use`)
        .hasAttribute("href", "#cj-list-star-fill");
      window.dispatchEvent(new Event("pageshow"));
      await settled();
      assert.dom(link("forum")).hasAttribute("aria-current", "page");
      await triggerEvent(link("lists"), "click", { metaKey: true });
      assert
        .dom(link("forum"))
        .hasAttribute("aria-current", "page", "new-window clicks do nothing");
    } finally {
      window.removeEventListener("click", stop);
    }
  });

  test("guests can open Partidas without signing in first", async function (assert) {
    await visit("/latest");
    const stop = (event) => event.preventDefault();
    window.addEventListener("click", stop);
    try {
      await click(link("plays"));
      assert.dom(link("plays")).hasAttribute("aria-current", "page");
      assert.dom(".login-fullpage").doesNotExist();
    } finally {
      window.removeEventListener("click", stop);
    }
  });
});

acceptance("Compara Jogos header nav - mobile", function (needs) {
  needs.mobileView();

  test("it keeps only Meu Comércio in the compact header", async function (assert) {
    await visit("/latest");

    assert
      .dom('.cj-header-nav .cj-nav-item[data-cj-nav="market"]')
      .isVisible("the market remains available beside search");
    assert
      .dom('.cj-header-nav .cj-nav-item[data-cj-nav="forum"]')
      .doesNotExist("destinations owned by the bottom bar stay out of the row");
  });
});

const HEADER = {
  userId: 19,
  counts: { trades: 2, plays: 3, market: 120, reconnect: 1 },
  market: {
    sections: [
      {
        items: [
          { href: "/profile/edit", label: "Dados", icon: "user-circle" },
          {
            href: "/my-orders",
            label: "Compras",
            icon: "shopping-bag",
            count: 1,
          },
        ],
      },
      {
        title: "Vendedor",
        items: [
          { href: "/my-sales", label: "Vendas", icon: "handshake", count: 118 },
          {
            href: "/account/integrations",
            label: "Integrações",
            icon: "plug",
            count: 1,
            warning: true,
          },
        ],
      },
    ],
    help: [{ href: "/f/t/faq/1", label: "FAQ" }],
  },
};

function onSharedOrigin(needs) {
  const original = settings.product_url;
  needs.hooks.beforeEach(() => (settings.product_url = window.location.origin));
  needs.hooks.afterEach(() => (settings.product_url = original));
}

const badge = (type) => `.cj-count-badge--${type} [aria-hidden]`;
const row = (href) =>
  `.cj-market-menu a[href="${window.location.origin}${href}"]`;

acceptance("Compara Jogos header nav - member", function (needs) {
  let body, authorization, down;

  needs.user({ id: 19, username: "ana" });
  onSharedOrigin(needs);
  needs.hooks.beforeEach(() => {
    body = HEADER;
    down = false;
  });
  needs.pretender((server, helper) => {
    server.get("/api/auth/token", () => [200, {}, "jwt"]);
    server.get("/api/forum-header", (request) => {
      if (down) {
        return [502, {}, ""];
      }
      authorization =
        request.requestHeaders.authorization ??
        request.requestHeaders.Authorization;
      return helper.response(body);
    });
  });

  test("it shows the catalog's counters and menu", async function (assert) {
    await visit("/latest");
    await waitFor(".cj-count-badge--trades");
    assert.strictEqual(authorization, "Bearer jwt");
    assert.dom(badge("trades")).hasText("2");
    assert.dom(badge("plays")).hasText("3");
    assert
      .dom('[data-cj-nav="plays"]')
      .hasAttribute("href", `${window.location.origin}/u/ana/plays`);
    assert.dom(badge("market")).hasText("99+");
    assert.dom(".cj-count-badge--market").hasClass("has-reconnect");

    await click('[data-cj-nav="market"]');
    assert.dom(".cj-market-menu__section").exists({ count: 2 });
    assert.dom(row("/profile/edit")).hasText("Dados");
    assert
      .dom(`${row("/my-sales")} .cj-market-menu__count [aria-hidden]`)
      .hasText("99+");
    assert
      .dom(`${row("/account/integrations")} .cj-market-menu__count`)
      .hasClass("is-warning");
    assert.dom(".cj-market-menu__help a").hasAttribute("href", "/f/t/faq/1");
  });

  test("a refresh keeps the open menu's links", async function (assert) {
    await visit("/latest");
    await waitFor(".cj-count-badge--trades");
    await click('[data-cj-nav="market"]');
    assert.dom(".cj-header-nav [aria-current]").exists({ count: 1 });
    assert
      .dom('[data-cj-nav="forum"]')
      .hasAttribute("aria-current", "page", "the menu is not a destination");
    const sales = find(row("/my-sales"));
    body = { ...HEADER, counts: { trades: 7 } };
    await this.container.lookup("service:cj-header").load();
    await settled();
    assert.dom(badge("trades")).hasText("7");
    assert.strictEqual(find(row("/my-sales")), sales);
  });

  test("an outage keeps the last counts", async function (assert) {
    await visit("/latest");
    await waitFor(".cj-count-badge--trades");
    const header = this.container.lookup("service:cj-header");
    down = true;
    await header.load();
    await settled();
    assert.dom(badge("trades")).hasText("2");
  });

  test("a failed load is not retried at once", async function (assert) {
    down = true;
    await visit("/latest");
    const header = this.container.lookup("service:cj-header");
    await header.load();
    let retries = 0;
    header.load = () => retries++;
    header.refresh();
    assert.strictEqual(retries, 0);
  });

  test("it keeps what the catalog could not read", async function (assert) {
    await visit("/latest");
    await waitFor(".cj-count-badge--trades");
    body = { userId: 19, counts: { plays: 9 } };
    await this.container.lookup("service:cj-header").load();
    await settled();
    assert.dom(badge("plays")).hasText("9");
    assert.dom(badge("trades")).hasText("2");
    await click('[data-cj-nav="market"]');
    assert.dom(row("/my-sales")).exists();
  });

  test("closing the market clears its menu", async function (assert) {
    await visit("/latest");
    await waitFor(".cj-count-badge--market");
    body = { userId: 19, counts: { market: 0 }, market: null };
    await click('[data-cj-nav="market"]');
    await waitFor(row("/profile"));
    assert.dom(row("/my-sales")).doesNotExist();
    assert.dom(".cj-count-badge--market").doesNotExist();
  });

  test("it ignores another member's data", async function (assert) {
    body = { ...HEADER, userId: 20 };
    await visit("/latest");
    assert.dom(".cj-count-badge").doesNotExist();
    await click('[data-cj-nav="market"]');
    await waitFor(row("/profile"));
    assert.dom(row("/profile")).exists("it falls back to one link");
  });
});

acceptance("Compara Jogos header nav - guest menu", function (needs) {
  let calls;

  onSharedOrigin(needs);
  needs.hooks.beforeEach(() => (calls = 0));
  needs.pretender((server, helper) => {
    server.get("/api/forum-header", () => {
      calls++;
      return helper.response({ ...HEADER, userId: null, counts: {} });
    });
  });

  test("guests load the menu only when they open it", async function (assert) {
    await visit("/latest");
    assert.strictEqual(calls, 0);
    await click('[data-cj-nav="market"]');
    await waitFor(row("/my-orders"));
    assert.strictEqual(calls, 1);
  });
});
