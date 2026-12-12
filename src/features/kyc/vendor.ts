/**
 * Liveness vendor SDK adapter: placeholder for [KYC vendor].
 *
 * To integrate a real vendor:
 *  1. Backend creates a vendor session: POST /api/kyc/liveness/session -> { sessionId, vendorToken }.
 *  2. Lazy-load the vendor's web SDK here (dynamic import or script tag added to CSP),
 *     mount it into `container`, and pass `vendorToken`.
 *  3. Resolve when the SDK reports completion. Never trust the client result:
 *     the backend fetches the verdict from the vendor (POST /api/kyc/liveness/result).
 */
export interface LivenessSdkResult {
  completed: boolean;
  cancelled?: boolean;
}

export async function runLivenessSdk(opts: { container: HTMLElement; vendorToken: string; signal?: AbortSignal }): Promise<LivenessSdkResult> {
  void opts.vendorToken;
  // Placeholder behaviour: show the user's camera (if allowed) for a few seconds.
  let stream: MediaStream | null = null;
  try {
    if (navigator.mediaDevices?.getUserMedia) {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.srcObject = stream;
      video.className = 'h-full w-full object-cover -scale-x-100';
      opts.container.replaceChildren(video);
    }
  } catch {
    // Camera denied/unavailable: the real SDK would surface its own error UI.
    return { completed: false, cancelled: true };
  }
  await new Promise((r) => setTimeout(r, 2500));
  stream?.getTracks().forEach((t) => t.stop());
  opts.container.replaceChildren();
  return { completed: true };
}
