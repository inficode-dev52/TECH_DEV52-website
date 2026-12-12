type Listener = () => void;

let openListener: Listener | null = null;

export function onOpenCookiePreferences(listener: Listener): () => void {
  openListener = listener;
  return () => {
    if (openListener === listener) openListener = null;
  };
}

export function openCookiePreferences(): void {
  openListener?.();
}
