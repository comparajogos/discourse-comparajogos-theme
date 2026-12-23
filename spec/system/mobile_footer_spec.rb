# frozen_string_literal: true

RSpec.describe "Compara mobile footer", mobile: true do
  fab!(:user)
  let!(:theme) { upload_theme }

  before do
    SiteSetting.chat_enabled = true
    SiteSetting.chat_allowed_groups = Group::AUTO_GROUPS[:everyone]
    SiteSetting.direct_message_enabled_groups = Group::AUTO_GROUPS[:everyone]
    Group.refresh_automatic_groups!
    SiteSetting.mobile_footer_navigation = true
    SiteSetting.mobile_footer_navigation_tabs = "main|chat"
    allow(LetterAvatar).to receive(:generate).and_return(
      Rails.root.join("spec/fixtures/images/logo.png").to_s
    )
  end

  it "keeps core filters and returns from a conversation to the channel list" do
    channel = Fabricate(:category_channel, name: "Geral")
    SiteSetting.chat_threads_enabled = true
    channel.update!(threading_enabled: true)
    channel.add(user)
    thread = Fabricate(:chat_thread, channel: channel, original_message_user: user)
    Fabricate(:chat_message, chat_channel: channel, thread: thread)
    thread.update!(replies_count: 1)
    thread.update_last_message_id!
    other = Fabricate(:user)
    dm = Fabricate(:direct_message_channel, users: [user, other])
    message = Fabricate(:chat_message, chat_channel: dm, user: other)
    dm.update!(last_message: message)
    sign_in(user)
    visit("/latest")
    expect(page).to have_css(".mobile-tab-bar .cj-tab-bar a", count: 5)
    expect(page).to have_no_css(".mobile-tab-bar__tabs")
    expect(page).to have_css(".mobile-tab-bar__views .nav-item_latest a")
    icon = page.evaluate_script(<<~JS)
      getComputedStyle(document.querySelector(".mobile-tab-bar__views .nav-item_latest a"), "::before").maskImage
    JS
    expect(icon).to include("image/svg+xml")
    expect(page).to have_css(".mobile-tab-bar__menu")
    expect(page).to have_css(".mobile-tab-bar__create")
    find(".cj-tab-bar [data-tab=chat]").click
    expect(page).to have_css(".mobile-tab-bar__views #c-footer-channels")
    %w[channels direct-messages threads].each do |view|
      tab = find(".mobile-tab-bar__views #c-footer-#{view}")
      expect(tab.evaluate_script('getComputedStyle(this, "::before").maskImage')).to include("image/svg+xml")
    end
    find(".chat-channel-row", text: "Geral").click
    expect(page).to have_css(".cj-tab-bar [data-tab=chat][aria-current]")
    expect(page).to have_no_css(".back-to-forum")
    expect(page).to have_css(".chat-composer__input")
    expect(page.evaluate_script(<<~JS)).to be(true)
      document.querySelector(".chat-composer__input").getBoundingClientRect().bottom <=
        document.querySelector(".cj-tab-bar").getBoundingClientRect().top
    JS
    find(".mobile-tab-bar-back").click
    expect(page).to have_css(".chat-channel-row", text: "Geral")
    find("#c-footer-direct-messages").click
    find(".chat-channel-row", text: other.username).click
    find(".mobile-tab-bar-back").click
    expect(page).to have_css("#c-footer-direct-messages.active")
    find(".cj-tab-bar [data-tab=forum]").click
    expect(page).to have_css(".mobile-tab-bar__views .nav-item_latest a")
  end

  it "keeps guest navigation below the compact forum controls" do
    SiteSetting.mobile_footer_navigation_tabs = "main"
    visit("/latest")
    expect(page).to have_css(".mobile-tab-bar.--no-tabs .cj-tab-bar")
    expect(page).to have_css(".mobile-tab-bar__login")
    expect(page.evaluate_script(<<~JS)).to be(true)
      document.querySelector(".mobile-tab-bar__login").getBoundingClientRect().bottom <=
        document.querySelector(".cj-tab-bar").getBoundingClientRect().top
    JS
  end

  it "keeps the standalone bar when the experiment is off" do
    SiteSetting.mobile_footer_navigation = false
    visit("/latest")
    expect(page).to have_css("nav.cj-tab-bar")
    expect(page).to have_no_css(".mobile-tab-bar")
  end
end
