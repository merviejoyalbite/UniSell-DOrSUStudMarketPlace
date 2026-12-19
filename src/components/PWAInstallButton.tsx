import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

type Variant = 'button' | 'sidebar' | 'card';

export const PWAInstallButton: React.FC<{
  variant?: Variant;
  alwaysShowGuide?: boolean;
}> = ({ variant = 'button', alwaysShowGuide = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="card-solid row" style={{ gap: 10 }}>
          <Smartphone size={18} color="var(--success)" />
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700 }}>App installed</h3>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              You are using UniSell as an installed app.
            </p>
          </div>
        </div>
      );
    }
    return null;
  }

  const canShow = isInstallable || isIOS || alwaysShowGuide;
  if (!canShow) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const label = isInstallable
    ? isAndroid
      ? 'Install Android App'
      : 'Install UniSell App'
    : isIOS
      ? 'Install on iPhone / iPad'
      : 'Install on phone';

  const trigger =
    variant === 'card' ? (
      <div className="card-solid stack">
        <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
          <Smartphone size={20} color="var(--primary)" style={{ marginTop: 2, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>Install UniSell App</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Add UniSell to your Android or iPhone home screen for full-screen launch and quick
              access.
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-full" onClick={handleClick}>
          <Download size={16} /> {label}
        </button>
      </div>
    ) : variant === 'sidebar' ? (
      <button type="button" className="nav-item" onClick={handleClick}>
        <Download size={18} /> {label}
      </button>
    ) : (
      <button type="button" className="btn btn-secondary btn-full" onClick={handleClick}>
        <Download size={16} /> {label}
      </button>
    );

  return (
    <>
      {trigger}

      {showGuide && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div className="modal-card stack" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <div className="row" style={{ gap: 8 }}>
                <Smartphone size={18} color="var(--primary)" />
                <h3 id="pwa-install-title" style={{ fontSize: 17, fontWeight: 700 }}>
                  {isIOS ? 'Install on iPhone / iPad' : 'Install on Android'}
                </h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setShowGuide(false)}
              >
                <X size={16} />
              </button>
            </div>

            {isIOS ? (
              <ol
                style={{
                  fontSize: 13.5,
                  color: 'var(--text-muted)',
                  lineHeight: 1.65,
                  paddingLeft: 18,
                  margin: 0,
                }}
              >
                <li>Open UniSell in <strong>Safari</strong>.</li>
                <li>Tap the <strong>Share</strong> button in the browser toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
              </ol>
            ) : (
              <ol
                style={{
                  fontSize: 13.5,
                  color: 'var(--text-muted)',
                  lineHeight: 1.65,
                  paddingLeft: 18,
                  margin: 0,
                }}
              >
                <li>Open UniSell directly in <strong>Google Chrome</strong> on your phone.</li>
                <li>Tap the menu button (<strong>⋮</strong>) at the top-right corner.</li>
                <li>Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) and confirm.</li>
              </ol>
            )}

            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => setShowGuide(false)}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
