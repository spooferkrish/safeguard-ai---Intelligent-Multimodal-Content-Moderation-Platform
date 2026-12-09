"use client";

import { useSyncExternalStore } from "react";

let memoryPreference = false;
function read() {
  try {
    return localStorage.getItem("safeguard-sidebar") === "collapsed";
  } catch {
    return memoryPreference;
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("safeguard-sidebar-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("safeguard-sidebar-change", callback);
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
      /* Keep navigation usable when storage is blocked. */
    }
    window.dispatchEvent(new Event("safeguard-sidebar-change"));
  }
  return { collapsed, toggle };
}
