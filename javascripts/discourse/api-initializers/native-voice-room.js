import { apiInitializer } from "discourse/lib/api";
import CjNativeVoiceRoom from "../components/cj-native-voice-room";

export default apiInitializer((api) => {
  if (
    document.documentElement.hasAttribute("data-native-shell") &&
    api.container.lookup("service:live-webrtc")
  ) {
    api.renderInOutlet("below-site-header", CjNativeVoiceRoom);
  }
});
