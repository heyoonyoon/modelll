/**
 * 서비스 종료 안내. 종료 시각은 빌드할 때 VITE_SHUTDOWN_AT(ISO 8601)으로 바꿀 수 있고, 없으면 아래 기본값을 쓴다.
 * 남은 날짜는 화면을 그릴 때마다 지금 시각으로 다시 센다(한국 시간의 날짜 기준).
 */
import { useEffect, useState } from 'react';
import { APP_NAME } from '../shared/app';
import type { Locale, TFunction } from './i18n';

const DEFAULT_SHUTDOWN_AT = '2027-01-03T00:00:00+09:00';
const ZONE = 'Asia/Seoul';
const DAY = 86_400_000;

function readShutdownAt(): Date {
  let raw: string | undefined;
  try {
    raw = import.meta.env?.VITE_SHUTDOWN_AT as string | undefined;
  } catch {
    raw = undefined;
  }
  const d = new Date(raw || DEFAULT_SHUTDOWN_AT);
  return Number.isNaN(d.getTime()) ? new Date(DEFAULT_SHUTDOWN_AT) : d;
}

export const SHUTDOWN_AT = readShutdownAt();

/** 한국 시간으로 그 시각이 속한 날짜(자정 기준 일수) */
function seoulDay(at: Date): number {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  return Math.floor(Date.parse(`${p}T00:00:00Z`) / DAY);
}

/** 종료일까지 남은 날 수(한국 시간 날짜 기준). 종료일 당일과 그 뒤는 0이다. */
export function daysLeft(now: Date, end: Date = SHUTDOWN_AT): number {
  return Math.max(0, seoulDay(end) - seoulDay(now));
}

/** 사람에게 보여 줄 종료일 */
export function shutdownDate(locale: Locale, end: Date = SHUTDOWN_AT): string {
  return new Intl.DateTimeFormat(locale, { timeZone: ZONE, dateStyle: 'long' }).format(end);
}

/** "{app} 서비스가 {date}에 종료됩니다. N일 남았습니다." */
export function shutdownNotice(t: TFunction, locale: Locale, now: Date): string {
  const left = daysLeft(now);
  const head = t('shutdown.notice', { app: APP_NAME, date: shutdownDate(locale) });
  return `${head} ${left > 0 ? t('shutdown.daysLeft', { count: left }) : t('shutdown.today')}`;
}

/** 지금 시각. 한 시간마다 다시 그려서 날짜가 바뀌면 남은 날도 바뀐다. */
export function useNow(intervalMs = 3_600_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
