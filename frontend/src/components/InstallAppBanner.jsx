import React, { useEffect, useState } from "react";
import { Download, X, Share, Smartphone } from "lucide-react";

let cachedDeferredPrompt = null;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    cachedDeferredPrompt = e;
  });
}

function isRunningStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIosDevice() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export default function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(() => cachedDeferredPrompt);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isInstalled, setIsInstalled] = useState(isRunningStandalone);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem("bulkfit_install_dismissed") === "true"
  );

  const ios = isIosDevice();

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      cachedDeferredPrompt = e;
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      cachedDeferredPrompt = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
    } else if (ios) {
      setShowIosGuide((v) => !v);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem("bulkfit_install_dismissed", "true");
    setDismissed(true);
  };

  if (isInstalled || dismissed || (!deferredPrompt && !ios)) {
    return null;
  }

  return (
    <div className="mb-5 rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-slate-800/80 via-slate-900/90 to-emerald-950/50 p-3.5 sm:px-5 shadow-lg animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center flex-shrink-0">
            <Smartphone size={19} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-100 leading-tight truncate">
              Install BulkFit App
            </p>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              Fast fullscreen experience right from your home screen
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
          >
            <Download size={14} />
            Install
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            title="Dismiss"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {showIosGuide && (
        <div className="mt-3 pt-3 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-300 animate-fade-in">
          <Share size={15} className="text-emerald-400 flex-shrink-0" />
          <span>
            Tap the <strong className="text-slate-100">Share</strong> button in Safari, then choose{" "}
            <strong className="text-emerald-400">Add to Home Screen</strong>.
          </span>
        </div>
      )}
    </div>
  );
}