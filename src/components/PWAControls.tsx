import React, {useState} from 'react';
import {Download, WifiOff, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  variant?: 'default' | 'subtle' | 'sidebar';
  showFallbackHint?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'default',
  showFallbackHint = false,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (showFallbackHint) {
      return (
        <span className="text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/60">
          Installed as standalone app
        </span>
      );
    }
    return null;
  }

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#D59E5E] border border-[#D59E5E]/30 rounded-lg hover:bg-[#D59E5E]/10 transition-colors whitespace-nowrap shrink-0'
      : variant === 'subtle'
      ? 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1F241E] dark:text-[#F2EDE4] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 rounded-lg hover:bg-[#1F241E]/5 dark:hover:bg-[#F2EDE4]/5 transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1F241E] bg-[#D59E5E] rounded-lg hover:bg-[#c89151] transition-colors whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClasses}>
        <Download className="w-3.5 h-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS || showFallbackHint) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={buttonClasses}
        >
          <Download className="w-3.5 h-3.5" />
          {isIOS ? 'Install on iOS' : 'Install App'}
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#151412]/70 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Install LIFE COMPASS"
          >
            <div className="w-full max-w-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 p-6 text-[#1F241E] dark:text-[#F2EDE4]">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-sans text-xl font-bold tracking-tight">Install Life Compass</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="p-1 rounded-md hover:bg-[#1F241E]/10 dark:hover:bg-[#F2EDE4]/10 transition-colors"
                  aria-label="Close installation guide"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-4 space-y-2.5 text-sm text-[#1F241E]/80 dark:text-[#F2EDE4]/80 leading-relaxed">
                  <li>1. Tap the Share button in the Safari browser toolbar.</li>
                  <li>2. Scroll down and select Add to Home Screen.</li>
                  <li>3. Tap Add to launch LIFE COMPASS in standalone mode.</li>
                </ol>
              ) : (
                <p className="mt-4 text-sm text-[#1F241E]/80 dark:text-[#F2EDE4]/80 leading-relaxed">
                  Open your browser address bar or menu and choose Install LIFE COMPASS (or Add to Home Screen) to run offline in a dedicated window.
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-6 w-full py-2.5 text-xs font-medium rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] hover:opacity-90 transition-opacity"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-lg bg-[#213026] border border-[#D59E5E]/40 px-4 py-2 text-xs font-medium text-[#F2EDE4] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#D59E5E]" />
      <span>Offline Mode — Local workspace and cached tools remain available.</span>
    </div>
  );
};
