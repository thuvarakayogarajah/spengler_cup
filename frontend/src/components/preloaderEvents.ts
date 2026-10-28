// Fired when the preloader starts leaving, so media can start from the beginning in view.
export const PRELOADER_DONE_EVENT = "hitsch:preloader-done";

export function isPreloading() {
  return document.documentElement.classList.contains("is-loading");
}
