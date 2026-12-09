"use client";

import { useSyncExternalStore } from "react";

let memoryPreference: boolean | null = null;
function read() {
  if (memoryPreference !== null) return memoryPreference;
  try {
    return localStorage.getItem("safeguard-sidebar") === "collapsed";
  } catch {
    return false;
  }
}
function subscribe(callback: () => void) {
  function changed(event: Event) {
    if (event.type === "storage") memoryPreference = null;
    callback();
  }
  window.addEventListener("storage", changed);
  window.addEventListener("safeguard-sidebar-change", changed);
  return () => {
    window.removeEventListener("storage", changed);
    window.removeEventListener("safeguard-sidebar-change", changed);
  };
}
export function useSidebarPreference() {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  function toggle() {
    memoryPreference = !collapsed;
    try {
      localStorage.setItem(
        "safeguard-sidebar",
        memoryPreference ? "collapsed" : "expanded",
      );
    } catch {
      /* The current tab keeps its preference when storage is blocked. */
    }
    window.dispatchEvent(new Event("safeguard-sidebar-change"));
  }
  return { collapsed, toggle };
}
