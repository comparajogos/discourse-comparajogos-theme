import { click, settled, triggerEvent, visit } from "@ember/test-helpers";
import { test } from "qunit";
import getURL from "discourse/lib/get-url";
import { acceptance } from "discourse/tests/helpers/qunit-helpers";
import { stubNonChannelAuthors } from "../helpers/channel-fixtures";

const bar = ".cj-tab-bar";
const link = (key) => `${bar} [data-tab="${key}"]`;
const product = settings.product_url.replace(/\/$/, "");

acceptance("Compara Jogos mobile navigation", function (needs) {
  needs.mobileView();
  needs.settings({ chat_enabled: true });
  needs.pretender(stubNonChannelAuthors);

  test("guests get public Lists, Chat and login returning to Plays", async function (assert) {
    await visit("/latest");
    assert.dom(bar).exists({ count: 1 });
    assert.dom(`${bar} a`).exists({ count: 5 });
    assert.dom(link("home")).hasAttribute("href", `${product}/`);
    assert.dom(link("forum")).hasAttribute("href", getURL("/latest"));
    assert
      .dom(link("plays"))
      .hasAttribute("href", `${product}/api/auth/login?returnPath=%2Fplays`)
      .hasClass("raw-link");
    assert.dom(link("lists")).hasAttribute("href", `${product}/lists`);
    assert.dom(link("lists")).hasAttribute("data-handoff");
    assert.dom(link("lists")).hasClass("raw-link", "Discourse leaves it alone");
    assert.dom(link("forum")).doesNotHaveAttribute("data-handoff");
    assert.dom(link("forum")).doesNotHaveClass("raw-link");
    assert.dom(link("chat")).hasAttribute("href", getURL("/chat"));
  });

  test("the forum stays current on discovery and topic pages", async function (assert) {
    for (const path of [
      "/latest",
      "/top",
      "/t/internationalization-localization/280",
    ]) {
      await visit(path);
      assert.dom(`${bar} [aria-current]`).exists({ count: 1 });
      assert.dom(link("forum")).hasAttribute("aria-current", "page");
      assert.dom(`${link("forum")} .cj-tab-icon > svg`).exists({ count: 4 });
      assert.dom(`${link("forum")} .tab-center`).exists({ count: 1 });
    }
  });

  test("document previews recover on abort, resumed interaction and Back", async function (assert) {
    await visit("/latest");
    assert.dom(link("forum")).hasAttribute("aria-current", "page");
    if (!window.navigation) {
      return;
    }
    for (const event of ["abort", "pageshow", "click", "native:navigate"]) {
      const controller = new AbortController();
      window.navigation.dispatchEvent(
        Object.assign(new Event("navigate"), {
          destination: { url: `${product}/lists`, sameDocument: false },
          signal: controller.signal,
        })
      );
      await settled();
      assert.dom(link("lists")).hasAttribute("aria-current", "page");
      window.dispatchEvent(new Event("pointerdown"));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
      await settled();
      assert.dom(link("lists")).hasAttribute("aria-current", "page");
      if (event === "abort") {
        controller.abort();
      } else {
        window.dispatchEvent(new Event(event));
      }
      await settled();
      assert.dom(link("forum")).hasAttribute("aria-current", "page");
    }
  });

  test("the app lights the arriving tab at once", async function (assert) {
    await visit("/latest");
    window.dispatchEvent(
      new CustomEvent("native:navigate", {
        detail: new URL(getURL("/chat"), window.location.href).href,
      })
    );
    await settled();
    assert.dom(link("chat")).hasAttribute("aria-current", "page");
    await visit("/top");
    assert.dom(link("forum")).hasAttribute("aria-current", "page");
  });

  test("a tap lights its tab before the destination loads", async function (assert) {
    await visit("/latest");
    const stop = (event) => event.preventDefault();
    window.addEventListener("click", stop);
    try {
      await click(link("lists"));
      assert.dom(link("lists")).hasAttribute("aria-current", "page");
      assert.dom(`${bar} [aria-current]`).exists({ count: 1 });
      await visit("/top");
      assert
        .dom(link("lists"))
        .hasAttribute("aria-current", "page", "a late route keeps the tap");
      document.documentElement.setAttribute("data-native-shell", "");
      try {
        await visit("/latest");
      } finally {
        document.documentElement.removeAttribute("data-native-shell");
      }
      assert
        .dom(link("forum"))
        .hasAttribute("aria-current", "page", "the app drops the switch");
      await click(link("lists"));
      await triggerEvent(link("home"), "click", { metaKey: true });
      assert
        .dom(link("forum"))
        .hasAttribute("aria-current", "page", "new-window taps change nothing");
    } finally {
      window.removeEventListener("click", stop);
    }
  });

  test("the theme setting disables the bar", async function (assert) {
    const original = settings.show_mobile_tab_bar;
    try {
      settings.show_mobile_tab_bar = false;
      await visit("/latest");
      assert.dom(bar).doesNotExist();
    } finally {
      settings.show_mobile_tab_bar = original;
    }
  });
});

acceptance("Compara Jogos member navigation", function (needs) {
  needs.mobileView();
  needs.user({ username: "forum-member" });
  needs.settings({ chat_enabled: false });

  test("members get personal lists, plays and no disabled Chat", async function (assert) {
    await visit("/latest");
    assert
      .dom(link("lists"))
      .hasAttribute("href", `${product}/u/forum-member/lists`);
    assert
      .dom(link("plays"))
      .hasAttribute("href", `${product}/plays`)
      .doesNotHaveAttribute("rel");
    assert.dom(link("chat")).doesNotExist();
  });
});

acceptance("Compara Jogos desktop navigation", function () {
  test("the mobile bar is absent", async function (assert) {
    await visit("/latest");
    assert.dom(bar).doesNotExist();
  });
});
