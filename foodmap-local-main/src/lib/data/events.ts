/**
 * Data-change notifications. Same-tab listeners are called directly; other
 * tabs (e.g. admin in one tab, storefront in another) are notified through a
 * BroadcastChannel so every open page refreshes immediately.
 */
type Listener = () => void;
const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;

function getChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel("foodmap-data");
    channel.onmessage = () => listeners.forEach((l) => l());
  }
  return channel;
}

export function emitDataChange() {
  try {
    getChannel()?.postMessage({ t: Date.now() });
  } catch {
    /* ignore */
  }
}

export function onRemoteDataChange(listener: Listener) {
  getChannel();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
