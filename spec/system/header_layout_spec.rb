# frozen_string_literal: true

RSpec.describe "Compara Jogos header" do
  fab!(:user)
  let!(:theme) { upload_theme }

  before do
    allow_any_instance_of(ApplicationController).to receive(
      :include_splash_screen?
    ).and_return(true)
    theme.update_setting(:product_url, Discourse.base_url)
    theme.save!
    SiteSetting.default_locale = "pt_BR"
    SiteSetting.chat_enabled = true
    SiteSetting.logo_small =
      Fabricate(:image_upload, color: "blue", width: 40, height: 40)
    SiteSetting.logo =
      Fabricate(:image_upload, color: "blue", width: 255, height: 80)
    allow(LetterAvatar).to receive(:generate).and_return(
      Rails.root.join("spec/fixtures/images/logo.png").to_s
    )
  end

  [false, true].each do |signed_in|
    it "keeps the #{signed_in ? "member" : "guest"} header aligned with the splash" do
      sign_in(user) if signed_in
      [320, 390, 640, 768, 1024, 1279, 1280, 1440].each do |width|
        resize_window(width: width, height: 900) do
          visit("/latest")
          expect(page).to have_css(
            signed_in ? ".d-header .current-user" : ".d-header .login-button"
          )
          expect(page).to have_css(
            ".cj-header-nav .cj-nav-item",
            count: width < 640 ? 1 : 5
          )
          expect(page).to have_css(".d-header .search-menu", count: 1)
          expect(page).to have_no_css(".d-header .search-dropdown")

          page.evaluate_async_script(
            "document.fonts.ready.then(arguments[0].bind(null, true))"
          )
          if width == 390
            expect(page).to have_css(
              'meta[name="viewport"]',
              visible: :all,
              count: 1
            )
            expect(page).to have_css(
              'meta[name="viewport"][content*="viewport-fit=cover"]',
              visible: :all
            )
            %w[
              apple-mobile-web-app-capable
              mobile-web-app-capable
            ].each do |name|
              expect(page).to have_css(
                %(meta[name="#{name}"][content="yes"]),
                visible: :all,
                count: 1
              )
            end
          end

          geometry = page.evaluate_script(<<~JS)
            (() => {
              const rect = selector => document.querySelector(selector).getBoundingClientRect();
              const splash = document.querySelector("#cj-splash");
              // Replay the server markup after fonts settle to compare both rows in one frame.
              splash.style.display = "flex";
              const compare = (placeholder, live) => {
                const a = rect(".cj-splash__" + placeholder);
                const b = rect(".d-header " + live);
                return ["x", "y", "width", "height"].map(key => Math.round(a[key] - b[key]));
              };
              const deltas = {
                shell: compare("shell", ".wrap"),
                logo: compare("logo", "#site-logo"),
                market: compare("market", '[data-cj-nav="market"]'),
                search: compare("search-control", ".search-menu"),
                account: compare("auth", ".panel"),
              };
              const bar = splash.querySelector(".cj-splash__tab-bar");
              const barHeight = bar.offsetHeight - parseFloat(getComputedStyle(bar).paddingBottom);
              splash.style.removeProperty("display");
              const links = [...document.querySelectorAll(".cj-nav-item")].filter(el => el.offsetWidth);
              const search = rect(".d-header .search-menu");
              const market = links.at(-1).getBoundingClientRect();
              return {
                deltas,
                barHeight,
                clickable: links.every(link => {
                  const box = link.getBoundingClientRect();
                  return link.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
                }),
                gap: innerWidth < 640 ? market.left - search.right : search.left - market.right,
                logo: rect("#site-logo").width,
                edge: rect(".d-header > .wrap").left,
                height: rect(".d-header > .wrap").height,
                search: search.width,
                labels: rect(".cj-nav-item__label").width,
                accountRight: rect(".d-header .panel").right,
                frameRight: rect(".d-header > .wrap").right,
              };
            })()
          JS
          aggregate_failures("at #{width}px") do
            expect(geometry["deltas"].values.flatten).to all(eq(0))
            expect(geometry["barHeight"]).to eq(width < 640 ? 56 : 0)
            expect(geometry["clickable"]).to be(true)
            expect(geometry["gap"]).to be >= 8
            expect(geometry["height"]).to eq(width < 640 ? 58 : 74)
            expect(geometry["edge"]).to eq(
              width < 640 ? 0 : width < 1024 ? 16 : 40
            )
            expect(geometry["frameRight"] - geometry["accountRight"]).to eq(
              width < 768 ? 12 : 16
            )
            expect(geometry["labels"] > 1).to eq(width >= 1280)
            expect(geometry["logo"]).to eq(80) if width == 320
            expect(geometry["logo"]).to eq(40) if width == 640
            expect(geometry["search"]).to eq(40) if width < 640
          end

          if width == 390
            expect(page).to have_css("body[data-cj-filter='latest']")
            expect(page.evaluate_script(<<~JS)).to eq(0)
              (() => {
                const trigger = document.querySelector(".list-control-toggle-link-trigger");
                const width = trigger.offsetWidth;
                delete document.body.dataset.cjFilter;
                const shift = trigger.offsetWidth - width;
                document.body.dataset.cjFilter = "latest";
                return shift;
              })()
            JS

            market = '[data-cj-nav="market"]'
            left = find(market).rect["x"]
            find("#cj-header-search-input").click
            try_until_success do
              expect(find(".cj-header-search").rect["width"]).to be > 100
              expect(find(market).rect["x"]).to be_within(1).of(left)
            end
          elsif width == 640
            page.execute_script(
              "document.body.style.minHeight = '200vh'; window.scrollTo(0, 100)"
            )
            try_until_success do
              expect(
                page.evaluate_script(
                  "document.querySelector('.d-header > .wrap').getBoundingClientRect().top"
                )
              ).to eq(0)
            end
          end
        end
      end
    end
  end

  it "marks Chat as current in the desktop loading header" do
    visit("/latest")
    expect(page).to have_css(".cj-header-nav [aria-current]")
    # Production serves the forum under /f, which only the canonical URL shows.
    { "/f/latest" => "users-three", "/f/chat/" => "chats-circle" }.each do |path, icon|
      filled = page.evaluate_script(<<~JS)
        (() => {
          document.querySelectorAll('link[rel="canonical"]').forEach(link => link.remove());
          document.head.insertAdjacentHTML("beforeend", '<link rel="canonical" href="https://example.com#{path}">');
          const splash = document.querySelector("#cj-splash");
          splash.style.display = "flex";
          const icons = [...splash.querySelectorAll(".cj-splash__nav svg")]
            .filter(svg => svg.getBoundingClientRect().width)
            .map(svg => svg.querySelector("use").getAttribute("href"));
          splash.style.removeProperty("display");
          return icons.filter(href => href.endsWith("-fill"));
        })()
      JS
      expect(filled).to eq(["#cj-#{icon}-fill"])
    end
  end

  it "keeps the forum current when Chat opens in its drawer" do
    SiteSetting.chat_allowed_groups = Group::AUTO_GROUPS[:everyone]
    sign_in(user)
    visit("/latest")
    current = '.cj-header-nav [aria-current="page"]'
    expect(page).to have_css("#{current}[data-cj-nav='forum']")
    page.execute_script(
      "Discourse.lookup('service:chat-state-manager').prefersDrawer()"
    )
    find('[data-cj-nav="chat"]').click
    expect(page).to have_css(".chat-drawer.is-expanded")
    expect(page).to have_css(current, count: 1)
    expect(page).to have_css("#{current}[data-cj-nav='forum']")
  end

  it "fills Chat once its page opens" do
    SiteSetting.chat_allowed_groups = Group::AUTO_GROUPS[:everyone]
    sign_in(user)
    visit("/latest")
    expect(page).to have_css('[data-cj-nav="forum"][aria-current="page"]')
    page.execute_script(
      "Discourse.lookup('service:chat-state-manager').prefersFullPage()"
    )
    find('[data-cj-nav="chat"]').click
    expect(page).to have_current_path(%r{/chat})
    chat = '[data-cj-nav="chat"][aria-current="page"]'
    expect(page).to have_css(chat)
    icons =
      page.evaluate_async_script(<<~JS, chat)
        const [selector, done] = arguments;
        setTimeout(() => done([...document.querySelector(selector).querySelectorAll(".cj-icon")]
          .map(icon => getComputedStyle(icon).opacity)), 200);
      JS
    expect(icons).to eq(%w[0 1])
  end
end
