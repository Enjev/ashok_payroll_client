/**
 * A tiny store for the one document viewer the whole app shares.
 *
 * Viewing is an action ("open this payslip"), not page state, so any handler — in a component
 * or a plain utility — can call openDocumentViewer() without threading props or a hook through
 * the page. <DocumentViewerHost /> is mounted once in App and renders whatever is open.
 */

export interface ViewerDocument {
  blob: Blob;
  filename: string;
}

type Listener = (doc: ViewerDocument | null) => void;

let current: ViewerDocument | null = null;
const listeners = new Set<Listener>();

export const openDocumentViewer = (doc: ViewerDocument): void => {
  current = doc;
  listeners.forEach((listener) => listener(current));
};

export const closeDocumentViewer = (): void => {
  current = null;
  listeners.forEach((listener) => listener(null));
};

export const subscribeDocumentViewer = (listener: Listener): (() => void) => {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
};
