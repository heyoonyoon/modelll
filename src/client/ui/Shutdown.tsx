/**
 * 서비스 종료 안내. 처음 화면 맨 위의 띠(ShutdownBanner)와 방에 들어올 때 뜨는 창(ShutdownModal, 탭마다 한 번).
 * 날짜와 남은 날은 shutdown.ts가 지금 시각으로 계산한다.
 */
import { useEffect, useRef, useState } from 'react';
import { useRoom, useTitle } from '../collab/hooks';
import { downloadJson, safeFilename } from '../export/exporters';
import { useLocale, useT } from '../i18n';
import { shutdownNotice, useNow } from '../shutdown';
import { toast } from './toast';
import './Shutdown.css';

export function ShutdownBanner() {
  const t = useT();
  const locale = useLocale();
  const now = useNow();
  return (
    <div className="shutdown-banner" role="status" data-testid="shutdown-banner">
      <strong>{shutdownNotice(t, locale, now)}</strong> {t('shutdown.banner')}
    </div>
  );
}

/** 같은 탭에서 이미 본 안내는 다시 띄우지 않는다(새로 고침마다 뜨지 않게). */
export const SHUTDOWN_SEEN_KEY = 'modelll.shutdownNoticeSeen';

function seen(): boolean {
  try {
    return sessionStorage.getItem(SHUTDOWN_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen(): void {
  try {
    sessionStorage.setItem(SHUTDOWN_SEEN_KEY, '1');
  } catch {
    // 저장할 수 없어도 창은 닫는다
  }
}

export function ShutdownModal() {
  const t = useT();
  const locale = useLocale();
  const now = useNow();
  const room = useRoom();
  const title = useTitle();
  const [open, setOpenState] = useState(() => !seen());
  const setOpen = (v: boolean) => {
    if (!v) markSeen();
    setOpenState(v);
  };
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    okRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  if (!open) return null;

  const saveJson = () => {
    try {
      downloadJson(room.doc, `${safeFilename(title)}.json`);
      toast(t('toast.jsonSaved'));
    } catch {
      toast(t('toast.jsonFailed'), 'error');
    }
  };

  return (
    <div
      className="shutdown-backdrop"
      data-testid="shutdown-modal"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="shutdown-dialog panel" role="alertdialog" aria-modal="true" aria-labelledby="shutdown-title" aria-describedby="shutdown-body">
        <h2 id="shutdown-title" className="shutdown-title">
          {t('shutdown.title')}
        </h2>
        <div id="shutdown-body" className="shutdown-body">
          <p className="shutdown-notice">{shutdownNotice(t, locale, now)}</p>
          <p>{t('shutdown.room')}</p>
        </div>
        <div className="shutdown-actions">
          <button type="button" className="btn" onClick={saveJson}>
            {t('export.saveJson')}
          </button>
          <button ref={okRef} type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
            {t('common.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
