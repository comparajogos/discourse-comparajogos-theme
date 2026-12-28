import Component from "@glimmer/component";
import { cached, tracked } from "@glimmer/tracking";
import { getOwner } from "@ember/owner";
import { service } from "@ember/service";
import { modifier } from "ember-modifier";
import { avatarUrl } from "discourse/lib/avatar-utils";
import getURL from "discourse/lib/get-url";
import { eq } from "discourse/truth-helpers";
import { i18n } from "discourse-i18n";

/** Tells the apps about the current voice room, and fills their floating window. */
export default class CjNativeVoiceRoom extends Component {
  @service currentUser;

  @tracked floating = false;

  live = getOwner(this).lookup("service:live-webrtc");
  rooms = getOwner(this).lookup("service:live-rooms");

  report = modifier((element, [id, name, slug, video]) => {
    if (id !== this.#id) {
      this.#id = id;
      this.#since = Date.now();
    }
    const message = JSON.stringify(
      id
        ? [
            {
              id: "room",
              title: name,
              text: i18n(themePrefix("voice_room")),
              url: location.origin + getURL(`/live/r/${slug}`),
              since: this.#since,
              video,
            },
          ]
        : []
    );
    if (message !== this.#sent) {
      this.#sent = message;
      window.webkit?.messageHandlers?.live?.postMessage(message);
      window.nativeShell?.postMessage(`live:${message}`);
    }
  });

  // Keeps the last speaker while nobody talks.
  remember = modifier((element, [id]) => {
    this.#lastShown = id;
  });

  play = modifier((element, [stream]) => {
    this.live.attachVideoStream(stream, element);
  });

  #id;
  #since;
  #sent;
  #lastShown;

  #float = ({ detail }) => (this.floating = detail);

  constructor() {
    super(...arguments);
    window.addEventListener("native:floating", this.#float);
  }

  willDestroy() {
    super.willDestroy(...arguments);
    window.removeEventListener("native:floating", this.#float);
  }

  // Only the list announces changes to who is in the room.
  get room() {
    const id = this.live.activeRoomId;
    return (
      id &&
      (this.rooms.rooms.find((room) => room.id === id) ?? this.live.activeRoom)
    );
  }

  get participants() {
    return this.room?.active_participants ?? [];
  }

  // A member who hid the call also stopped receiving its video.
  get hasVideo() {
    return (
      this.live.watchingRoomId === this.room?.id &&
      this.participants.some((person) => this.#kind(person))
    );
  }

  @cached
  get shown() {
    const others = this.participants.filter(
      ({ id }) => id !== this.currentUser?.id
    );
    const person =
      others.find(({ is_screen_sharing }) => is_screen_sharing) ??
      others.find(({ id }) =>
        this.rooms.isParticipantSpeaking(this.room.id, id)
      ) ??
      others.find(({ id }) => id === this.#lastShown) ??
      others.find((other) => this.#kind(other)) ??
      others[0] ??
      this.participants[0];
    if (!person) {
      return null;
    }
    const kind = this.#kind(person);
    return {
      id: person.id,
      name: person.username,
      avatar: avatarUrl(person.avatar_template, "huge"),
      kind,
      isSelf: person.id === this.currentUser?.id,
      stream: kind && this.#stream(person),
      revision: this.live.remoteStreamsRevision,
    };
  }

  #kind(person) {
    return person.is_screen_sharing
      ? "screen"
      : person.is_video_on
        ? "camera"
        : null;
  }

  #stream(person) {
    return person.id === this.currentUser?.id
      ? this.live.localVideoStream
      : this.live.remoteStreamFor(this.room.id, person.id);
  }

  <template>
    <div
      hidden
      {{this.report this.room.id this.room.name this.room.slug this.hasVideo}}
    ></div>
    {{#if this.floating}}
      {{#if this.shown}}
        <div class="cj-floating-room" {{this.remember this.shown.id}}>
          {{#if this.shown.stream}}
            <video
              autoplay
              class={{if
                (eq this.shown.kind "screen")
                "--screen"
                (if this.shown.isSelf "--mirrored")
              }}
              muted
              playsinline
              {{this.play this.shown.stream this.shown.revision}}
            ></video>
          {{else}}
            <img alt="" src={{this.shown.avatar}} />
          {{/if}}
          <span>{{this.shown.name}}</span>
        </div>
      {{/if}}
    {{/if}}
  </template>
}
