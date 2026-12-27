// A direct WebRTC link to one peer: a single channel, in order and without
// loss. Offers, answers and candidates travel through the room.

/** A link that is being made or stands. */
export interface DirectLink {
  send(bytes: Uint8Array): void;
  /** What the other end said about the link, through the room. Any shape: it is a peer's. */
  take(data: unknown): void;
  close(): void;
}
export interface DirectEvents {
  signal(data: unknown): void;
  open(): void;
  message(bytes: Uint8Array): void;
  /** Once, whether it had opened or not. Not called after close(). */
  closed(): void;
}
/** Starts a link. `offering` is true on the end that calls. */
export type OpenDirect = (offering: boolean, on: DirectEvents) => DirectLink;

const CONNECT_TIMEOUT_MS = 20_000;
/** An interrupted link has this long to recover by itself. */
const RECOVER_MS = 4000;
/** Candidates kept until the description is there, at most. */
const MAX_EARLY = 100;

/** Links over WebRTC, or null where there is none, as in Node: then all goes through the room. */
export function webRtc(stunUrls: string[]): OpenDirect | null {
  if (typeof RTCPeerConnection === 'undefined') return null;
  return (offering, on) => {
    const pc = new RTCPeerConnection({ iceServers: stunUrls.length > 0 ? [{ urls: stunUrls }] : [] });
    // The same number on both ends: no waiting for one to announce the channel to the other.
    const channel = pc.createDataChannel('game', { negotiated: true, id: 0 });
    channel.binaryType = 'arraybuffer';
    const early: RTCIceCandidateInit[] = [];
    let described = false;
    let opened = false;
    let closed = false;
    let recover: ReturnType<typeof setTimeout> | undefined;

    const shut = (): boolean => {
      if (closed) return false;
      closed = true;
      clearTimeout(connect);
      clearTimeout(recover);
      channel.close();
      pc.close();
      return true;
    };
    const fail = (): void => {
      if (shut()) on.closed();
    };
    const connect = setTimeout(fail, CONNECT_TIMEOUT_MS);
    const open = (): void => {
      if (opened || closed) return;
      opened = true;
      clearTimeout(connect);
      on.open();
    };
    const describe = async (): Promise<void> => {
      await pc.setLocalDescription();
      if (!closed && pc.localDescription) on.signal({ sdp: pc.localDescription.toJSON() });
    };

    channel.onopen = open;
    channel.onclose = fail;
    channel.onmessage = (e: MessageEvent) => {
      if (closed || !(e.data instanceof ArrayBuffer)) return;
      open();
      on.message(new Uint8Array(e.data));
    };
    pc.onicecandidate = (e) => {
      if (e.candidate && !closed) on.signal({ ice: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      clearTimeout(recover);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') fail();
      else if (pc.connectionState === 'disconnected') recover = setTimeout(fail, RECOVER_MS);
    };
    if (offering) describe().catch(fail);

    const take = async (data: unknown): Promise<void> => {
      if (typeof data !== 'object' || data === null) return;
      if ('ice' in data) {
        const ice = data.ice as RTCIceCandidateInit;
        if (described) await pc.addIceCandidate(ice);
        else if (early.length < MAX_EARLY) early.push(ice);
      } else if ('sdp' in data) {
        const sdp = data.sdp as RTCSessionDescriptionInit;
        await pc.setRemoteDescription(sdp);
        described = true;
        for (const ice of early.splice(0)) await pc.addIceCandidate(ice);
        if (sdp.type === 'offer') await describe();
      }
    };
    return {
      send(bytes) {
        if (channel.readyState === 'open') channel.send(bytes as Uint8Array<ArrayBuffer>);
      },
      take: (data) => void take(data).catch(fail),
      close: () => void shut(),
    };
  };
}
