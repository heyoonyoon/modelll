/**
 * 첫 화면. 새 방 만들기, 코드로 들어가기, 최근 방 목록, 그 아래에 기능 설명
 * (이름의 l 세 개가 뜻하는 설계 세 단계, AI로 그리기, 이용 안내, 지원하는 표기).
 * 이름과 색은 여기서 정하지 않는다. 방에 처음 들어갈 때 묻고, 방 안에서 내 아바타를 눌러 바꾼다.
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { ROOM_ID_PATTERN } from '../../shared/types';
import { APP_NAME, formatDateTime, formatNumber, useT } from '../i18n';
import { LanguageSelect } from '../i18n/LanguageSelect';
import { forgetRoom, getRecentRooms, type RecentRoom } from '../identity';
import { navigate, newRoomId, roomPath } from '../router';
import { noteCreated, track } from '../telemetry';
import { LogoMark } from '../ui/LogoMark';
import { Toaster } from '../ui/toast';
import { REPO_URL, formatStars, useGithubStars } from './githubStars';
import { HOME_RAILS_ENABLED, RailAd } from '../ads/AdSlot';
import { HomeAi } from './HomeAi';
import { HomeFacts } from './HomeFeatures';
import { NewDiagramDialog } from './HomeNewDialog';
import { HomeNotation } from './HomeNotation';
import { HomePreview } from './HomePreview';
import { HomeStages } from './HomeStages';
import { extractRoomId, relativeTime } from './homeUtils';
import { Reveal } from './motion';
import { ShutdownBanner } from '../ui/Shutdown';
import './Home.css';

/** 주소로 갈 수 없는 id가 섞여 있으면 뺀다 */
function loadRecent(): RecentRoom[] {
  return getRecentRooms().filter((r) => ROOM_ID_PATTERN.test(r.id));
}

/** GitHub 저장소로 가는 링크. 별 수를 알면 숫자를, 모르면 이름을 로고 옆에 적는다 */
function GithubLink() {
  const t = useT();
  const stars = useGithubStars();
  return (
    <a
      className="home-gh"
      href={REPO_URL}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={stars === null ? t('home.github.open') : t('home.github.openWithStars', { count: stars, stars: formatNumber(stars) })}
      data-testid="github-link"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
      </svg>
      <span className="home-gh-count">{stars === null ? 'GitHub' : formatStars(stars)}</span>
    </a>
  );
}

/** 양옆 광고(160×600)가 본문을 가리지 않고 들어가는 창 크기인지 */
const RAILS_QUERY = '(min-width: 1440px) and (min-height: 760px)';
function useWideForRails(): boolean {
  const [wide, setWide] = useState(() => HOME_RAILS_ENABLED && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(RAILS_QUERY).matches);
  useEffect(() => {
    if (!HOME_RAILS_ENABLED || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(RAILS_QUERY);
    const update = () => setWide(mq.matches);
    mq.addEventListener('change', update);
    update();
    return () => mq.removeEventListener('change', update);
  }, []);
  return wide;
}

export function Home() {
  const t = useT();
  const [joinValue, setJoinValue] = useState('');
  const [joinError, setJoinError] = useState(false);
  const [recent, setRecent] = useState(loadRecent);
  const [now, setNow] = useState(() => Date.now());
  /** 새 다이어그램을 어떻게 시작할지 고르는 창 */
  // 열린 안내 창. 지금은 '기존 ERD 옮기기' 버튼만 연다
  const [newOpen, setNewOpen] = useState<null | 'migrate'>(null);
  const joinRef = useRef<HTMLInputElement>(null);
  // 넓은 화면에서는 본문을 조금 좁히고 양옆에 광고를 세운다
  const rails = useWideForRails();
  const joinId = useId();
  const joinErrorId = useId();
  const recentTitleId = useId();
  const notationTitleId = useId();

  // 검색 엔진이 그린 뒤의 제목을 쓰므로 이름만이 아니라 무엇을 하는 곳인지까지 적는다
  const pageTitle = t('home.pageTitle');
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  // 다른 탭에서 방을 열거나 시간이 흐르면 최근 목록과 "N분 전" 표시를 맞춘다
  useEffect(() => {
    const refresh = () => {
      setRecent(loadRecent());
      setNow(Date.now());
    };
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    track('home_view');
  }, []);

  const createRoom = () => {
    const id = newRoomId();
    noteCreated(id);
    navigate(roomPath(id));
  };

  const join = () => {
    const id = extractRoomId(joinValue);
    if (!id) {
      setJoinError(true);
      joinRef.current?.focus();
      return;
    }
    navigate(roomPath(id));
  };

  const onJoinKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    // 한글 조합 중의 Enter는 글자 확정이다
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    join();
  };

  const openRecent = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    // 새 탭으로 열기 같은 브라우저 기본 동작은 그대로 둔다
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(roomPath(id));
  };

  const forget = (id: string) => {
    forgetRoom(id);
    setRecent(loadRecent());
  };

  const focusField = (el: HTMLInputElement | null) => {
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  };

  return (
    <div className={`home${newOpen ? ' is-locked' : ''}${rails ? ' has-rails' : ''}`}>
      {rails && (
        <>
          <RailAd side="left" />
          <RailAd side="right" />
        </>
      )}
      <ShutdownBanner />
      <nav className="home-nav" aria-label={t('home.nav.label')}>
        <div className="home-nav-inner">
          <div className="home-nav-start">
            <div className="home-brand">
              <LogoMark className="home-logo" size={22} />
              <span className="home-brand-name">{APP_NAME}</span>
            </div>
            <GithubLink />
          </div>
          <div className="home-nav-end">
            <LanguageSelect className="home-lang" />
          </div>
        </div>
      </nav>

      <main>
        <header className="home-hero">
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              {/* 줄을 나누는 자리는 언어마다 다르므로 세 줄을 따로 번역한다 */}
              <h1 className="home-title">
                {t('home.hero.title1')}
                <br />
                {t('home.hero.title2')}
                <br />
                {t('home.hero.title3')}
              </h1>
              <p className="home-lead">{t('home.hero.lead')}</p>
              <div className="home-actions">
                <button
                  type="button"
                  className="home-create"
                  data-testid="create-room"
                  onClick={createRoom}
                >
                  {t('home.hero.create')}
                </button>
                <button
                  type="button"
                  className="home-create home-create-alt"
                  data-testid="migrate-room"
                  aria-haspopup="dialog"
                  onClick={() => setNewOpen('migrate')}
                >
                  {t('home.migrate.title')}
                </button>
                <button type="button" className="home-link" onClick={() => focusField(joinRef.current)}>
                  {t('home.hero.join')}
                </button>
              </div>
            </div>
            <HomePreview />
          </div>
        </header>

        <div className="home-wrap">
          <div className="home-start">
            <Reveal as="section" aria-labelledby={recentTitleId} data-testid={recent.length > 0 ? 'recent-rooms' : undefined}>
              <h2 id={recentTitleId} className="home-section-title">
                {t('home.recent.title')}
              </h2>
              {recent.length > 0 ? (
                <ul className="home-recent">
                  {recent.map((room) => {
                    const title = (typeof room.title === 'string' && room.title.trim()) || t('doc.untitled');
                    const when = relativeTime(room.visitedAt, now);
                    return (
                      <li key={room.id} className="home-recent-item">
                        <a className="home-recent-link" href={roomPath(room.id)} data-testid="recent-room" onClick={(e) => openRecent(e, room.id)}>
                          <span className="home-recent-main">
                            <span className="home-recent-title">{title}</span>
                            <span className="home-recent-code">{room.id}</span>
                          </span>
                          {when && (
                            <time
                              className="home-recent-time"
                              dateTime={new Date(room.visitedAt).toISOString()}
                              title={formatDateTime(room.visitedAt)}
                            >
                              {when}
                            </time>
                          )}
                        </a>
                        <button
                          type="button"
                          className="home-recent-forget"
                          title={t('home.recent.forgetTitle')}
                          aria-label={t('home.recent.forgetLabel', { title })}
                          data-testid="forget-room"
                          onClick={() => forget(room.id)}
                        >
                          {t('home.recent.forget')}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="home-empty">
                  <p className="home-empty-title">{t('home.recent.emptyTitle')}</p>
                  <p className="home-empty-body">{t('home.recent.emptyBody')}</p>
                </div>
              )}
              <p className="home-hint" data-testid="recent-expiry">
                {t('home.recent.expiry')}
              </p>
            </Reveal>

            <Reveal as="aside" className="home-side" delay={80}>
              <section className="home-join" aria-label={t('home.hero.join')}>
                <label className="home-label" htmlFor={joinId}>
                  {t('home.join.label')}
                </label>
                <div className="home-join-row">
                  <input
                    id={joinId}
                    ref={joinRef}
                    className={joinError ? 'home-input is-invalid' : 'home-input'}
                    type="text"
                    value={joinValue}
                    placeholder={t('home.join.placeholder')}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-invalid={joinError}
                    aria-describedby={joinError ? joinErrorId : undefined}
                    data-testid="join-input"
                    onChange={(e) => {
                      setJoinValue(e.target.value);
                      setJoinError(false);
                    }}
                    onKeyDown={onJoinKeyDown}
                  />
                  <button type="button" className={joinValue.trim() ? 'home-btn is-ready' : 'home-btn'} data-testid="join-button" onClick={join}>
                    {t('home.join.submit')}
                  </button>
                </div>
                {joinError && (
                  <p id={joinErrorId} className="home-error" role="alert" data-testid="join-error">
                    {t('home.join.error')}
                  </p>
                )}
              </section>
            </Reveal>
          </div>

          <HomeStages />
          <HomeAi />
          <HomeFacts />

          <section className="home-notation" aria-labelledby={notationTitleId}>
            <Reveal>
              <h2 id={notationTitleId} className="home-section-title">
                {t('home.notation.title')}
              </h2>
              <p className="home-section-sub">{t('home.notation.sub')}</p>
            </Reveal>
            <HomeNotation />
          </section>
        </div>
      </main>
      <footer className="home-legal">
        <a href="/privacy.html">{t('home.privacy')}</a>
      </footer>
      {newOpen && <NewDiagramDialog start={newOpen} onClose={() => setNewOpen(null)} onBlank={createRoom} />}
      {/* 복사 결과를 알리는 알림. 방 화면에서는 상단 바가 그린다 */}
      <Toaster />
    </div>
  );
}
