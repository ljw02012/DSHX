/* DSHX mobile adaptation (browser half). DSHX original, no DSHA code. */
window.__ModuleLoader__.load({ id: "dshx-mobile", factory: (require) => {
  "use strict";

  const React = require("react");
  const inject = ["layout", "slots"];
  const MOBILE_QUERY = "(max-width: 1023px) and (pointer: coarse), (max-width: 767px)";
  const COMPOSER_INPUT = "[data-composer-input]";
  const CSS = `
  html[data-dshx-mobile] {
    height: 100% !important;
    overflow: hidden !important;
    background: var(--dsw-alias-bg-base, #f7fafa);
    -webkit-text-size-adjust: 100%;
    touch-action: pan-y pinch-zoom;
    overscroll-behavior-x: none;
    --dshx-surface: var(--dsw-alias-bg-base, #f7fafa);
    --dshx-container: var(--dsw-alias-bg-module-platform, #eef4f4);
    --dshx-container-high: var(--dsw-alias-bg-module-platform, #e6efef);
    --dshx-line: var(--dsw-alias-border-l3, rgba(11, 36, 48, .16));
    --dshx-accent: var(--dsw-alias-brand-primary, #00616b);
    --dshx-on-surface: var(--dsw-alias-label-primary, #0b2430);
    --dshx-on-surface-variant: var(--dsw-alias-label-secondary, #3e5c67);
  }
  html[data-dshx-mobile] body {
    height: 100% !important;
    overflow: hidden !important;
    overscroll-behavior: none !important;
    background: var(--dshx-surface) !important;
    touch-action: pan-y pinch-zoom;
    -webkit-tap-highlight-color: transparent;
  }
  html[data-dshx-mobile] body[data-ds-dark-theme] {
    --dshx-surface: var(--dsw-alias-bg-base, #0b1113);
    --dshx-container: var(--dsw-alias-bg-module-platform, #1c2527);
    --dshx-container-high: var(--dsw-alias-bg-module-platform, #222d2f);
    --dshx-line: var(--dsw-alias-border-l3, rgba(232, 246, 250, .16));
    --dshx-on-surface: var(--dsw-alias-label-primary, #e8f6fa);
    --dshx-on-surface-variant: var(--dsw-alias-label-secondary, #a7c0c9);
  }
  html[data-dshx-mobile] [data-dshx-frame] {
    box-sizing: border-box !important;
    height: var(--dshx-vh, 100%) !important;
    grid-template-columns: minmax(0, 1fr) 0 0 !important;
    padding-top: var(--dsha-safe-area-inset-top, env(safe-area-inset-top, 0px)) !important;
    padding-bottom: var(--dsha-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) !important;
    background: var(--dshx-surface) !important;
  }
  html[data-dshx-mobile] [data-dshx-frame] > [class*="_centerCol"] {
    grid-area: 1 / 1 / 2 / 2 !important;
    min-width: 0 !important;
    background: var(--dshx-surface) !important;
  }
  html[data-dshx-mobile] [data-dshx-frame][data-sidebar-drawer] > [class*="_sidebarCol"] {
    width: min(86vw, 340px) !important;
    border-radius: 0 20px 20px 0 !important;
    background: var(--dshx-surface) !important;
    border-right: 1px solid var(--dshx-line);
    box-shadow: 6px 0 24px rgba(0, 0, 0, .16);
  }
  html[data-dshx-mobile] [data-dshx-frame][data-sidebar-drawer][data-sidebar-collapsed] > [class*="_sidebarCol"] {
    box-shadow: none;
  }
  html[data-dshx-mobile] [data-dshx-frame] > [class*="_drawerMask"] {
    background: rgba(0, 0, 0, .32) !important;
  }
  html[data-dshx-mobile] [data-dshx-frame] > [class*="_rightbarCol"] {
    grid-area: auto !important;
  }
  html[data-dshx-mobile] [data-dshx-frame]:not([data-rightbar-collapsed]) > [class*="_rightbarCol"] {
    position: fixed !important;
    inset: 0 !important;
    z-index: 1300 !important;
    width: auto !important;
    max-width: 100vw !important;
    background: var(--dshx-surface) !important;
    padding-top: var(--dsha-safe-area-inset-top, env(safe-area-inset-top, 0px)) !important;
    padding-bottom: var(--dsha-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) !important;
  }
  html[data-dshx-mobile] [data-dshx-frame]:not([data-rightbar-collapsed]) > [class*="_rightbarCol"] > * {
    width: 100% !important;
    max-width: 100% !important;
  }
  html[data-dshx-mobile] [data-composer-card] {
    background: var(--dshx-container) !important;
    border: 1px solid var(--dshx-line) !important;
    border-radius: 24px !important;
    box-shadow: none !important;
  }
  html[data-dshx-mobile] [data-composer-input] {
    font-size: 16px !important;
    line-height: 1.5 !important;
  }
  html[data-dshx-mobile] input:not([type="checkbox"]):not([type="radio"]):not([type="file"]),
  html[data-dshx-mobile] textarea {
    font-size: 16px !important;
  }
  html[data-dshx-mobile] [class*="_composerSeat"] {
    padding-bottom: max(10px, env(safe-area-inset-bottom, 0px));
  }
  html[data-dshx-mobile] [data-dshx-frame][data-dshx-tight] [class*="_composerSeat"] {
    z-index: 120 !important;
  }
  html[data-dshx-mobile] [data-dshx-frame][data-dshx-tight] [data-composer-dock] {
    display: none !important;
  }
  html[data-dshx-mobile] [data-dshx-frame] header:has([class*="_headerLeading"]) {
    background: var(--dshx-surface) !important;
    border-bottom: 1px solid var(--dshx-line) !important;
  }
  .dshx-attach {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    margin: 0 2px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--dshx-container-high);
    color: var(--dshx-on-surface-variant);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: transform .16s ease, background .16s ease;
  }
  .dshx-attach:active {
    transform: scale(.92);
    background: color-mix(in srgb, var(--dshx-accent) 18%, transparent);
  }
  `;

  function DshxAttachButton() {
    const english = (document.documentElement.lang || "").toLowerCase().startsWith("en");
    const label = english ? "Attach files" : "添加文件";
    return React.createElement(
      "button",
      {
        type: "button",
        className: "dshx-attach",
        "data-dshx-attach": "",
        "aria-label": label,
        title: label,
        onClick: (event) => {
          const card = event.currentTarget.closest("[data-composer-card]") ||
            document.querySelector("[data-composer-card]");
          const input = card && card.querySelector('input[type="file"]');
          if (input && !input.disabled) input.click();
        },
      },
      React.createElement(
        "svg",
        {
          viewBox: "0 0 24 24",
          width: 18,
          height: 18,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.9,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true",
        },
        React.createElement("path", {
          d: "M21.4 11.05 12.25 20.2a5.5 5.5 0 0 1-7.78-7.78l9.9-9.9a3.7 3.7 0 0 1 5.23 5.23l-9.9 9.9a1.9 1.9 0 0 1-2.69-2.69l8.85-8.85",
        })
      )
    );
  }

  function apply(ctx) {
    if (document.getElementById("dshx-mobile-style")) return;
    const root = document.documentElement;
    const style = document.createElement("style");
    style.id = "dshx-mobile-style";
    style.textContent = CSS;
    document.head.appendChild(style);

    if (ctx.slots && typeof ctx.slots.inject === "function") {
      try {
        ctx.slots.inject("conversation.input.left", () => ctx.slots.register({
          name: "conversation.input.left",
          id: "dshx-mobile-attach",
          order: 10,
          inject: () => ({}),
        }, DshxAttachButton));
      } catch (error) {
        console.warn("[dshx-mobile] attach slot unavailable", error);
      }
    }

    const frameOf = () => document.querySelector("[data-shell-overlay]")?.parentElement || null;
    const isMobile = () => root.hasAttribute("data-dshx-mobile");
    const drawerOpen = (targetFrame) => Boolean(targetFrame &&
      targetFrame.hasAttribute("data-sidebar-drawer") &&
      !targetFrame.hasAttribute("data-sidebar-collapsed"));

    let frame = null;
    let raf = 0;
    let observer = null;
    let swipe = null;
    let suppressClickUntil = 0;
    const media = window.matchMedia(MOBILE_QUERY);
    const hookedEditors = new WeakSet();

    function hookEditor(input) {
      const editor = input && input.__lexicalEditor;
      if (!editor || hookedEditors.has(editor) || !(editor._commands instanceof Map)) return;
      let enter = null;
      let lineBreak = null;
      for (const command of editor._commands.keys()) {
        if (!command || typeof command !== "object") continue;
        if (command.type === "KEY_ENTER_COMMAND") enter = command;
        if (command.type === "INSERT_LINE_BREAK_COMMAND") lineBreak = command;
      }
      if (!enter || !lineBreak || typeof editor.registerCommand !== "function") return;
      try {
        editor.registerCommand(enter, (payload) => {
          const event = typeof KeyboardEvent !== "undefined" && payload instanceof KeyboardEvent
            ? payload : null;
          if (payload !== null && event === null) return false;
          if (event && (event.isComposing || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey))
            return false;
          for (const menu of document.querySelectorAll("[data-trigger-menu]")) {
            const box = menu.getBoundingClientRect();
            if (box.width > 0 && box.height > 0) return false;
          }
          if (event) event.preventDefault();
          editor.dispatchCommand(lineBreak, false);
          return true;
        }, 4 | 8);
        hookedEditors.add(editor);
      } catch (error) {
        console.warn("[dshx-mobile] composer key hook unavailable", error);
      }
    }

    function syncViewport() {
      if (!isMobile()) {
        root.style.removeProperty("--dshx-vh");
        return;
      }
      const viewport = window.visualViewport;
      const height = Math.min(window.innerHeight || 0, viewport ? viewport.height : window.innerHeight || 0);
      if (height > 0) root.style.setProperty("--dshx-vh", Math.round(height) + "px");
      const active = document.activeElement;
      if (active && active.closest && active.closest(COMPOSER_INPUT) && window.scrollY !== 0)
        window.scrollTo(0, 0);
    }

    function measureTight() {
      if (!frame || !isMobile()) {
        if (frame) frame.removeAttribute("data-dshx-tight");
        return;
      }
      const seat = frame.querySelector('[class*="_composerSeat"]');
      const header = frame.querySelector('header:has([class*="_headerLeading"])');
      if (!seat || !header) {
        frame.removeAttribute("data-dshx-tight");
        return;
      }
      const seatRect = seat.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();
      if (seatRect.width === 0 || seatRect.height === 0 || headerRect.height === 0) {
        frame.removeAttribute("data-dshx-tight");
        return;
      }
      frame.toggleAttribute("data-dshx-tight", seatRect.top < headerRect.bottom + 2);
    }

    // Watch only until the shell frame appears. Streaming output mutates the
    // conversation constantly; leaving a subtree observer attached would waste
    // battery, so it disconnects on the first successful frame lookup.
    function watchForFrame() {
      if (observer || (frame && frame.isConnected)) return;
      observer = new MutationObserver(() => {
        if (!frame || !frame.isConnected) schedule();
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }

    function reconcile() {
      const found = frameOf();
      if (found) {
        if (found !== frame) {
          if (frame) frame.removeAttribute("data-dshx-frame");
          frame = found;
          frame.setAttribute("data-dshx-frame", "");
        } else if (!frame.hasAttribute("data-dshx-frame")) {
          frame.setAttribute("data-dshx-frame", "");
        }
        if (observer) {
          observer.disconnect();
          observer = null;
        }
      } else {
        watchForFrame();
      }
      syncViewport();
      measureTight();
    }

    function schedule() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        reconcile();
      });
    }

    function onMediaChange() {
      if (media.matches) root.setAttribute("data-dshx-mobile", "");
      else root.removeAttribute("data-dshx-mobile");
      schedule();
    }

    function closeKeyboard() {
      const active = document.activeElement;
      if (active && active.matches && active.matches(COMPOSER_INPUT) && active.blur) active.blur();
    }

    function onTouchStart(event) {
      if (!isMobile() || event.touches.length !== 1 || !frame) {
        swipe = null;
        return;
      }
      const touch = event.touches[0];
      const target = event.target instanceof Element ? event.target : null;
      if (drawerOpen(frame)) {
        const drawer = frame.querySelector('[class*="_sidebarCol"]');
        swipe = drawer && target && drawer.contains(target)
          ? { x: touch.clientX, y: touch.clientY, dx: 0, dy: 0, open: true }
          : null;
      } else if (touch.clientX <= 30) {
        swipe = { x: touch.clientX, y: touch.clientY, dx: 0, dy: 0, open: false };
      } else {
        swipe = null;
      }
    }

    function onTouchMove(event) {
      if (!swipe || event.touches.length !== 1) return;
      const touch = event.touches[0];
      swipe.dx = touch.clientX - swipe.x;
      swipe.dy = touch.clientY - swipe.y;
    }

    function onTouchEnd() {
      if (!swipe) return;
      const gesture = swipe;
      swipe = null;
      if (Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.25) return;
      const opening = !gesture.open && gesture.dx >= 68;
      const closing = gesture.open && gesture.dx <= -68;
      if (!opening && !closing) return;
      suppressClickUntil = (window.performance ? performance.now() : Date.now()) + 420;
      if (opening) closeKeyboard();
      ctx.layout.toggleSidebar();
    }

    const disposers = [];
    const listen = (target, type, handler, options) => {
      target.addEventListener(type, handler, options);
      disposers.push(() => target.removeEventListener(type, handler, options));
    };

    listen(media, "change", onMediaChange);
    listen(window, "resize", schedule, { passive: true });
    listen(window, "orientationchange", schedule, { passive: true });
    if (window.visualViewport) {
      listen(window.visualViewport, "resize", schedule, { passive: true });
      listen(window.visualViewport, "scroll", schedule, { passive: true });
    }
    listen(document, "touchstart", onTouchStart, { passive: true });
    listen(document, "touchmove", onTouchMove, { passive: true });
    listen(document, "touchend", onTouchEnd, { passive: true });
    listen(document, "touchcancel", () => { swipe = null; }, { passive: true });
    listen(document, "focusin", (event) => {
      const target = event.target instanceof Element ? event.target.closest(COMPOSER_INPUT) : null;
      if (target) hookEditor(target);
      schedule();
    }, true);
    listen(document, "focusout", schedule, true);
    listen(document, "keydown", (event) => {
      if (event.key === "Enter") {
        const target = event.target instanceof Element ? event.target.closest(COMPOSER_INPUT) : null;
        if (target) hookEditor(target);
      }
      if (event.key === "Escape" && isMobile() && drawerOpen(frame)) {
        if (document.querySelector('[role="dialog"][aria-modal="true"]:not([data-shortcut-modal="sidebar"])'))
          return;
        ctx.layout.toggleSidebar();
      }
    }, true);
    listen(document, "click", (event) => {
      if (window.performance && performance.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!isMobile() || !drawerOpen(frame) || !(event.target instanceof Element)) return;
      const drawer = frame.querySelector('[class*="_sidebarCol"]');
      if (!drawer || !drawer.contains(event.target)) return;
      if (event.target.closest('[class*="sessionRow"] button') ||
          event.target.closest('button[class*="panelRow"][aria-haspopup="menu"]')) return;
      if (event.target.closest('[class*="newSession"],[class*="sessionRow"],[class*="searchResultRow"],[class*="searchResultWorkspace"],[class*="panelRow"]')) {
        setTimeout(() => {
          if (drawerOpen(frame)) ctx.layout.toggleSidebar();
        }, 0);
      }
    }, true);

    ctx.effect(() => {
      onMediaChange();
      reconcile();
      return () => {
        if (observer) observer.disconnect();
        if (raf) cancelAnimationFrame(raf);
        for (const dispose of disposers) dispose();
        style.remove();
        root.removeAttribute("data-dshx-mobile");
        root.style.removeProperty("--dshx-vh");
        if (frame) {
          frame.removeAttribute("data-dshx-frame");
          frame.removeAttribute("data-dshx-tight");
        }
      };
    }, "dshx-mobile: mobile shell");
  }

  return { inject, apply };
} });
