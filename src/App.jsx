import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import adelaProfileImage from './img/artist/adéla/icons/adela_profile.jpg';
import arianaGrandeProfileImage from './img/artist/ariana grande/icon/ariana grande icon.jpg';
import slayyyterProfileImage from './img/artist/slayyyter/slayyyter-profile.jpg';
import slayyyterAlbumCover from './img/artist/slayyyter/worstmaninamerica_cover.jpg';
import imagePlaceholder from './img/musicfy-image-placeholder.svg';
import { STORY_THEMES, renderStoryCard } from './storyCard';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

let youtubeIframeApiPromise;

const loadYoutubeIframeApi = () => {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeIframeApiPromise) return youtubeIframeApiPromise;

  youtubeIframeApiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      resolve(window.YT);
    };

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => reject(new Error('Não foi possível carregar o player do YouTube.'));
    document.head.appendChild(script);
  });

  return youtubeIframeApiPromise;
};

const getYoutubeVideoId = (value) => {
  try {
    const url = new URL(value.startsWith('http') ? value : `https://${value}`);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';

    if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] || '';
    } else if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      videoId = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] || '';
    }

    return /^[\w-]{11}$/.test(videoId) ? videoId : '';
  } catch {
    return '';
  }
};

const MUSIC_GENRES = ['Pop', 'K-pop', 'R&B', 'Hip-Hop', 'Rap', 'Rock', 'Indie', 'Alternative', 'Electronic', 'Funk', 'MPB', 'Jazz', 'Classical', 'Country'];

const normalizeGenre = (genre) => String(genre || '')
  .trim()
  .toLocaleLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

const splitGenreNames = (value) => String(value || '')
  .split(/[,/|]/)
  .map((genre) => genre.trim())
  .filter(Boolean);

const mergeGenreOptions = (genres = []) => {
  const options = new Map();
  [...MUSIC_GENRES, ...genres.map((genre) => typeof genre === 'string' ? genre : genre?.name || '')]
    .map((genre) => genre.trim())
    .filter(Boolean)
    .forEach((genre) => {
      const key = normalizeGenre(genre);
      if (!options.has(key)) options.set(key, genre);
    });
  return [...options.values()];
};

const getArtistFallbackImage = (artist) => {
  const name = String(artist?.name || '').trim().toLocaleLowerCase();
  if (name === 'adéla') return adelaProfileImage;
  if (name === 'ariana grande') return arianaGrandeProfileImage;
  if (name === 'slayyyter') return slayyyterProfileImage;
  return imagePlaceholder;
};

const getReleaseFallbackImage = (release) => (
  String(release?.title || '').trim().toLocaleLowerCase() === 'wor$t girl in america'
    ? slayyyterAlbumCover
    : imagePlaceholder
);

const getArtistAccentColor = (artist) => artist?.accent_color || '#31b6c5';

const renderTrackTitle = (track) => {
  const title = String(track?.title || '');
  const featuredArtists = track?.featured_artists || [];
  if (!featuredArtists.length) return title;

  const featMatch = title.match(/(\(\s*(?:feat\.?|ft\.?|featuring)\s+)([^)]*)(\))/i);
  const artistPattern = featuredArtists
    .map((artist) => artist.name)
    .filter(Boolean)
    .sort((first, second) => second.length - first.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (!featMatch || !artistPattern.length) {
    if (/\b(?:feat\.?|ft\.?|featuring)\b/i.test(title)) return title;
    return (
      <>
        {title} <span className="track-title-featured-credit">(feat. {featuredArtists.map((artist, index) => (
          <span key={artist.id}>
            {index > 0 ? ', ' : ''}
            <Link to={`/artists/${artist.id}`} className="track-title-featured-link">{artist.name}</Link>
          </span>
        ))})</span>
      </>
    );
  }

  const artistMatcher = new RegExp(`(${artistPattern.join('|')})`, 'gi');
  const featParts = featMatch[2].split(artistMatcher);
  const linkedFeat = featParts.map((part, index) => {
    const artist = featuredArtists.find((item) => item.name.toLocaleLowerCase() === part.toLocaleLowerCase());
    return artist
      ? <Link key={`${artist.id}-${index}`} to={`/artists/${artist.id}`} className="track-title-featured-link">{part}</Link>
      : part;
  });

  return (
    <>
      {title.slice(0, featMatch.index)}
      {featMatch[1]}
      <span className="track-title-featured-credit">{linkedFeat}</span>
      {featMatch[3]}
      {title.slice(featMatch.index + featMatch[0].length)}
    </>
  );
};

const accentPalette = [
  // Vermelhos & Rosas
  ['Salmão', '#fda4af'], ['Coral', '#fb7185'], ['Rosa claro', '#f472b6'],
  ['Rosa choque', '#ec4899'], ['Chiclete', '#db2777'], ['Framboesa', '#be123c'],
  ['Vermelho vivo', '#ef4444'], ['Rubi', '#dc2626'], ['Carmesim', '#b91c1c'],
  ['Vinho', '#991b1b'], ['Borgonha', '#881337'], ['Sangria', '#7f1d1d'],

  // Laranjas & Pêssegos
  ['Damasco', '#fed7aa'], ['Pêssego', '#fdba74'], ['Laranja claro', '#fb923c'],
  ['Laranja', '#f97316'], ['Tangerina', '#ea580c'], ['Terracota', '#c2410c'],
  ['Ferrugem', '#9a3412'],

  // Amarelos & Dourados
  ['Creme', '#fef08a'], ['Canário', '#fde047'], ['Amarelo sol', '#facc15'],
  ['Amarelo ouro', '#eab308'], ['Âmbar', '#f59e0b'], ['Mel', '#d97706'],
  ['Mostarda', '#ca8a04'], ['Ocre', '#a16207'],

  // Verdes
  ['Lima néon', '#a3e635'], ['Verde lima', '#84cc16'], ['Oliva claro', '#65a30d'],
  ['Musgo', '#4d7c0f'], ['Oliva escuro', '#3f6212'], ['Menta', '#6ee7b7'],
  ['Verde menta', '#34d399'], ['Verde esmeralda', '#10b981'], ['Verde jade', '#059669'],
  ['Verde trevo', '#16a34a'], ['Floresta', '#166534'], ['Verde pinho', '#14532d'],

  // Cianos & Turquesas
  ['Água-marinha', '#5eead4'], ['Verde água', '#2dd4bf'], ['Turquesa', '#14b8a6'],
  ['Teal', '#0d9488'], ['Aqua', '#22d3ee'], ['Ciano', '#06b6d4'],
  ['Ciano profundo', '#0891b2'], ['Marinho escuro', '#164e63'],

  // Azuis
  ['Azul glacial', '#7dd3fc'], ['Azul celeste', '#38bdf8'], ['Azul oceano', '#0ea5e9'],
  ['Azul cerúleo', '#0284c7'], ['Azul céu', '#60a5fa'], ['Azul elétrico', '#2563eb'],
  ['Azul royal', '#1d4ed8'], ['Cobalto', '#1e40af'], ['Safira', '#1e3b8a'],
  ['Azul noite', '#1e3a8a'], ['Meia-noite', '#172554'],

  // Índigos, Violetas & Roxos
  ['Pervinca', '#a5b4fc'], ['Índigo claro', '#818cf8'], ['Índigo', '#6366f1'],
  ['Índigo profundo', '#4f46e5'], ['Lavanda', '#c4b5fd'], ['Violeta claro', '#a78bfa'],
  ['Violeta', '#8b5cf6'], ['Ametista', '#7c3aed'], ['Lilás', '#c084fc'],
  ['Roxo', '#a855f7'], ['Púrpura', '#9333ea'], ['Uva', '#7e22ce'],
  ['Berinjela', '#581c87'], ['Ameixa', '#4c1d95'], ['Orquídea', '#e879f9'],
  ['Magenta', '#d946ef'], ['Fúcsia', '#c026d3'], ['Fúcsia profundo', '#a21caf'],

  // Terrosos & Neutros
  ['Areia', '#e7e5e4'], ['Linho', '#d6d3d1'], ['Caramelo', '#b45309'],
  ['Bronze', '#92400e'], ['Chocolate', '#78350f'], ['Café', '#451a03'],
  ['Pérola', '#e2e8f0'], ['Prata', '#94a3b8'], ['Grafite', '#64748b'],
  ['Cinza ardósia', '#475569'], ['Chumbo', '#334155'], ['Obsidiana', '#1e293b'],
  ['Carvão', '#0f172a'],
];

const AccentPicker = ({ label, value, onChange }) => (
  <fieldset className="accent-picker">
    <legend>{label}</legend>
    <div className="accent-picker-options">
      {accentPalette.map(([name, color]) => (
        <button
          key={color}
          type="button"
          className={`accent-swatch${value === color ? ' is-selected' : ''}`}
          style={{ '--accent-swatch': color }}
          aria-label={name}
          title={name}
          aria-pressed={value === color}
          onClick={() => onChange(color)}
        />
      ))}
      {value && (
        <button type="button" className="accent-clear" onClick={() => onChange('')} title="Remover cor">
          Sem cor
        </button>
      )}
    </div>
  </fieldset>
);

const parseDisplayDate = (value) => {
  if (value == null || value === '') return null;

  const rawValue = String(value).trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawValue);
  const normalizedValue = isDateOnly
    ? `${rawValue}T00:00:00Z`
    : rawValue.replace(' ', 'T');
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalizedValue);
  const parsedDate = value instanceof Date
    ? value
    : new Date(isDateOnly || hasTimezone ? normalizedValue : `${normalizedValue}Z`);

  return Number.isNaN(parsedDate.getTime())
    ? null
    : { date: parsedDate, timeZone: isDateOnly ? 'UTC' : 'America/Sao_Paulo', isDateOnly };
};

const getDateTimeAttribute = (value) => parseDisplayDate(value)?.date.toISOString();

const formatDate = (value, includeTime = false) => {
  const parsedValue = parseDisplayDate(value);
  if (!parsedValue) return value == null || value === '' ? '' : String(value);

  const options = {
    timeZone: parsedValue.timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  };
  if (includeTime && !parsedValue.isDateOnly) {
    options.hour = '2-digit';
    options.minute = '2-digit';
    options.hourCycle = 'h23';
  }

  return parsedValue.date.toLocaleString('pt-BR', options);
};

const formatFeedDate = (value) => formatDate(value);
const formatDateTime = (value) => formatDate(value, true);

const handleImageError = (event, fallbackImage) => {
  const image = event.currentTarget;
  const fallbackUrl = new URL(fallbackImage, window.location.href).toString();
  if (image.src === fallbackUrl) {
    image.removeAttribute('src');
    return;
  }
  image.src = fallbackImage;
};

function ArtworkBackdrop({ src, className }) {
  const canvases = useRef([]);
  const isGif = typeof src === 'string' && (/\.gif(?:$|[?#])/i.test(src) || /^data:image\/gif/i.test(src));
  const [activeFrame, setActiveFrame] = useState(-1);
  const [canvasFailed, setCanvasFailed] = useState(false);

  useEffect(() => {
    setActiveFrame(-1);
    setCanvasFailed(false);
    if (!isGif || !src) return undefined;

    let active = true;
    let currentFrame = 0;
    let timer;
    const image = new Image();

    const drawFrame = (frameIndex) => {
      const canvas = canvases.current[frameIndex];
      if (!canvas || !image.naturalWidth || !image.naturalHeight) return false;

      const width = 320;
      const height = 160;
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D context is unavailable.');

      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const drawWidth = image.naturalWidth * scale;
      const drawHeight = image.naturalHeight * scale;
      context.clearRect(0, 0, width, height);
      context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
      return true;
    };

    image.onload = () => {
      try {
        if (!drawFrame(currentFrame)) throw new Error('Could not render the animated artwork.');
        setActiveFrame(currentFrame);
        timer = window.setInterval(() => {
          try {
            const nextFrame = 1 - currentFrame;
            if (drawFrame(nextFrame)) {
              currentFrame = nextFrame;
              setActiveFrame(nextFrame);
            }
          } catch (error) {
            if (active) {
              window.clearInterval(timer);
              setCanvasFailed(true);
              console.warn('Could not create a slow animated artwork backdrop.', error);
            }
          }
        }, 3500);
      } catch (error) {
        if (active) {
          setCanvasFailed(true);
          console.warn('Could not create a slow animated artwork backdrop.', error);
        }
      }
    };
    image.onerror = () => {
      if (active) {
        setCanvasFailed(true);
        console.warn('Could not load the animated artwork for its backdrop.');
      }
    };
    image.src = src;

    return () => {
      active = false;
      window.clearInterval(timer);
      image.onload = null;
      image.onerror = null;
    };
  }, [src, isGif]);

  return (
    <div className={`artwork-backdrop ${className || ''}`} aria-hidden="true">
      {(!isGif || canvasFailed || activeFrame < 0) && (
        <img className="artwork-backdrop-image" src={src} alt="" />
      )}
      {isGif && !canvasFailed && [0, 1].map((frameIndex) => (
        <canvas
          key={frameIndex}
          ref={(canvas) => { canvases.current[frameIndex] = canvas; }}
          className={`artwork-backdrop-frame${activeFrame === frameIndex ? ' is-visible' : ''}`}
        />
      ))}
    </div>
  );
}

const uploadImage = async (file) => {
  const formData = new FormData();
  formData.append('image', file);
  const response = await api.post('/uploads/image', formData);
  const apiOrigin = new URL(api.defaults.baseURL, window.location.origin).origin;
  return new URL(response.data.url, apiOrigin).toString();
};

const resolveApiAssetUrl = (value) => {
  const apiOrigin = new URL(api.defaults.baseURL, window.location.origin).origin;
  return new URL(value, apiOrigin).toString();
};

const AuthContext = createContext();
const ShellAccentContext = createContext(() => {});
const AlbumVideoPlayerContext = createContext(null);

function useAuth() {
  return useContext(AuthContext);
}

function isAccountApproved(user) {
  return Boolean(user && Number(user.is_approved) === 1);
}

function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('musicfy-token') || '');
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('musicfy-user');
    return raw ? JSON.parse(raw) : null;
  });

  useLayoutEffect(() => {
    if (token) {
      localStorage.setItem('musicfy-token', token);
      api.defaults.headers.common.Authorization = `Bearer ${token}`;
    } else {
      localStorage.removeItem('musicfy-token');
      delete api.defaults.headers.common.Authorization;
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user);
      })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status === 401) {
          setToken('');
          setUser(null);
          return;
        }
        console.error('Unable to refresh the current account:', error);
      });

    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (user) {
      localStorage.setItem('musicfy-user', JSON.stringify(user));
    } else {
      localStorage.removeItem('musicfy-user');
    }
  }, [user]);

  const login = (tokenValue, userValue) => {
    setToken(tokenValue);
    setUser(userValue);
  };

  const logout = () => {
    setToken('');
    setUser(null);
  };

  const updateUser = useCallback((updates) => {
    setUser((current) => {
      if (!current) return current;
      const hasChanges = Object.entries(updates).some(([key, value]) => current[key] !== value);
      return hasChanges ? { ...current, ...updates } : current;
    });
  }, []);

  const value = useMemo(() => ({ token, user, login, logout, updateUser }), [token, user, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function ProtectedRoute({ admin = false, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  if (admin && user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('musicfy-theme') === 'light' ? 'light' : 'dark');

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('musicfy-theme', theme);
  }, [theme]);

  return (
    <AuthProvider>
      <AppContent
        theme={theme}
        onToggleTheme={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
      />
    </AuthProvider>
  );
}

function AppContent({ theme, onToggleTheme }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [shellAccent, setShellAccent] = useState('');
  const isAuthRoute = pathname === '/auth';

  return (
    <AlbumVideoPlayerProvider>
      <ShellAccentContext.Provider value={setShellAccent}>
        <div
          className={`app-shell${shellAccent ? ' has-shell-accent' : ''}${isAuthRoute ? ' is-auth-route' : ''}`}
          style={shellAccent ? { '--shell-accent': shellAccent } : undefined}
        >
          <Navbar theme={theme} onToggleTheme={onToggleTheme} />
          <div className={`app-layout${user?.is_suspended ? ' is-account-suspended' : ''}`}>
            <Sidebar />
            <main className="page-shell">
              {user && !user.is_suspended && !isAccountApproved(user) && (
                <div className="account-approval-notice" role="status">
                  <strong>Conta em análise</strong>
                  <span>
                    Você pode navegar e ler o conteúdo. As interações serão liberadas após a aprovação da equipe administrativa; atualize a página depois de receber a confirmação.
                  </span>
                </div>
              )}
              <AccountAccessGate>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/artists" element={<ArtistsPage />} />
                  <Route path="/social" element={<ProtectedRoute><SocialPage /></ProtectedRoute>} />
                  <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
                  <Route path="/community" element={<Navigate to="/social" replace />} />
                  <Route path="/artists/:artistId" element={<ArtistDetailPage />} />
                  <Route path="/releases/:releaseId" element={<ReleaseDetailPage />} />
                  <Route path="/playlists/:playlistId" element={<PlaylistPage />} />
                  <Route path="/profile/:userId" element={<ProfilePage />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/admin" element={<ProtectedRoute admin><AdminPage /></ProtectedRoute>} />
                </Routes>
              </AccountAccessGate>
            </main>
          </div>
        </div>
      </ShellAccentContext.Provider>
    </AlbumVideoPlayerProvider>
  );
}

function AlbumVideoPlayerProvider({ children }) {
  const { pathname } = useLocation();
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isPlayerClosed, setIsPlayerClosed] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [progress, setProgress] = useState({ current: 0, duration: 0 });
  const [playerError, setPlayerError] = useState('');
  const playerRef = useRef(null);
  const queueRef = useRef([]);
  const pendingAlbumQueueRef = useRef([]);
  const currentIndexRef = useRef(0);
  const hasStartedRef = useRef(false);
  const countdownTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const playerHostRef = useRef(null);
  const previousPathnameRef = useRef(pathname);
  const [inlineBounds, setInlineBounds] = useState(null);
  const currentTrack = queue[currentIndex] || null;
  const isInline = Boolean(currentTrack && pathname === `/releases/${currentTrack.releaseId}`);

  const clearAutoAdvance = useCallback(() => {
    window.clearTimeout(countdownTimerRef.current);
    window.clearInterval(countdownIntervalRef.current);
    countdownTimerRef.current = null;
    countdownIntervalRef.current = null;
    setCountdown(0);
  }, []);

  const setCurrent = useCallback((nextQueue, nextIndex) => {
    queueRef.current = nextQueue;
    currentIndexRef.current = nextIndex;
    setQueue(nextQueue);
    setCurrentIndex(nextIndex);
  }, []);

  const registerAlbum = useCallback((tracks, preferredTrackId) => {
    if (!tracks.length) return;

    pendingAlbumQueueRef.current = tracks;
    const previousQueue = queueRef.current;
    const sameAlbum = previousQueue[0]?.releaseId === tracks[0].releaseId;
    if (previousQueue.length && !sameAlbum && hasStartedRef.current) return;

    const previousTrackId = sameAlbum ? previousQueue[currentIndexRef.current]?.id : null;
    let nextIndex = tracks.findIndex((track) => track.id === previousTrackId);
    if (nextIndex < 0) nextIndex = tracks.findIndex((track) => track.id === preferredTrackId);
    if (nextIndex < 0) nextIndex = 0;

    const trackChanged = previousQueue[currentIndexRef.current]?.id !== tracks[nextIndex]?.id;
    setCurrent(tracks, nextIndex);
    if (trackChanged && playerRef.current) {
      clearAutoAdvance();
      setPlayerError('');
      setProgress({ current: 0, duration: 0 });
      if (!isPlayerClosed && !isMinimized) playerRef.current.cueVideoById(tracks[nextIndex].videoId);
    }
  }, [clearAutoAdvance, isMinimized, isPlayerClosed, setCurrent]);

  const selectTrack = useCallback((trackId) => {
    let selectedQueue = queueRef.current;
    let nextIndex = selectedQueue.findIndex((track) => track.id === trackId);
    if (nextIndex < 0) {
      selectedQueue = pendingAlbumQueueRef.current;
      nextIndex = selectedQueue.findIndex((track) => track.id === trackId);
    }
    if (nextIndex < 0) return;

    clearAutoAdvance();
    setPlayerError('');
    setProgress({ current: 0, duration: 0 });
    pendingAlbumQueueRef.current = selectedQueue;
    setCurrent(selectedQueue, nextIndex);
    hasStartedRef.current = true;
    setHasStarted(true);
    setIsMinimized(false);
    setIsPlayerClosed(false);
    const selectedTrack = selectedQueue[nextIndex];
    window.requestAnimationFrame(() => {
      if (queueRef.current[currentIndexRef.current]?.id === selectedTrack.id) {
        playerRef.current?.loadVideoById(selectedTrack.videoId);
      }
    });
  }, [clearAutoAdvance, setCurrent]);

  const advanceTrack = useCallback((direction = 1) => {
    const nextIndex = currentIndexRef.current + direction;
    const nextTrack = queueRef.current[nextIndex];
    if (!nextTrack) return;

    clearAutoAdvance();
    setPlayerError('');
    setProgress({ current: 0, duration: 0 });
    setCurrent(queueRef.current, nextIndex);
    hasStartedRef.current = true;
    setHasStarted(true);
    setIsMinimized(false);
    setIsPlayerClosed(false);
    if (playerRef.current) playerRef.current.loadVideoById(nextTrack.videoId);
  }, [clearAutoAdvance, setCurrent]);

  const togglePlayback = useCallback(() => {
    if (!playerRef.current || !currentTrack) return;
    if (isPlaying) {
      playerRef.current.pauseVideo();
      return;
    }
    hasStartedRef.current = true;
    setHasStarted(true);
    playerRef.current.playVideo();
  }, [currentTrack, isPlaying]);

  const closePlayer = useCallback(() => {
    clearAutoAdvance();
    playerRef.current?.pauseVideo();
    playerRef.current?.seekTo(0, true);
    hasStartedRef.current = false;
    setHasStarted(false);
    setIsPlaying(false);
    setIsMinimized(false);
    setIsPlayerClosed(true);
    setProgress({ current: 0, duration: 0 });
  }, [clearAutoAdvance]);

  const minimizePlayer = useCallback(() => {
    if (hasStarted && !isPlayerClosed) setIsMinimized(true);
  }, [hasStarted, isPlayerClosed]);

  useEffect(() => {
    if (!queue.length) return undefined;
    let active = true;
    loadYoutubeIframeApi()
      .then((youtube) => {
        if (!active || !playerHostRef.current || playerRef.current) return;
        playerRef.current = new youtube.Player(playerHostRef.current, {
          videoId: queueRef.current[currentIndexRef.current]?.videoId,
          playerVars: {
            autoplay: 0,
            controls: 1,
            enablejsapi: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              const track = queueRef.current[currentIndexRef.current];
              if (!track) return;
              if (hasStartedRef.current) event.target.loadVideoById(track.videoId);
              else event.target.cueVideoById(track.videoId);
            },
            onStateChange: (event) => {
              if (event.data === youtube.PlayerState.PLAYING) {
                clearAutoAdvance();
                hasStartedRef.current = true;
                setHasStarted(true);
                setIsPlaying(true);
              } else if (event.data === youtube.PlayerState.PAUSED) {
                setIsPlaying(false);
              } else if (event.data === youtube.PlayerState.ENDED) {
                setIsPlaying(false);
                if (!queueRef.current[currentIndexRef.current + 1]) return;
                setCountdown(3);
                countdownIntervalRef.current = window.setInterval(() => {
                  setCountdown((remaining) => Math.max(remaining - 1, 0));
                }, 1000);
                countdownTimerRef.current = window.setTimeout(() => {
                  const nextIndex = currentIndexRef.current + 1;
                  const nextTrack = queueRef.current[nextIndex];
                  if (nextTrack) {
                    setCurrent(queueRef.current, nextIndex);
                    hasStartedRef.current = true;
                    setHasStarted(true);
                    setProgress({ current: 0, duration: 0 });
                    event.target.loadVideoById(nextTrack.videoId);
                  }
                  clearAutoAdvance();
                }, 3000);
              }
            },
            onError: () => setPlayerError('Não foi possível reproduzir este clipe.'),
          },
        });
      })
      .catch((error) => {
        if (active) {
          console.error('Falha ao carregar o player do YouTube.', error);
          setPlayerError(error.message);
        }
      });

    return () => {
      active = false;
      clearAutoAdvance();
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [Boolean(queue.length), clearAutoAdvance, setCurrent]);

  useEffect(() => {
    if (!hasStarted) return undefined;
    const interval = window.setInterval(() => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      setProgress({
        current: player.getCurrentTime() || 0,
        duration: player.getDuration() || 0,
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasStarted]);

  useEffect(() => {
    if (previousPathnameRef.current !== pathname && !isInline && hasStarted && !isPlayerClosed) {
      setIsMinimized(true);
    }
    previousPathnameRef.current = pathname;
  }, [pathname, isInline, hasStarted, isPlayerClosed]);

  useEffect(() => {
    if (isInline || !currentTrack || !playerRef.current || !window.YT?.PlayerState) return;
    const state = playerRef.current.getPlayerState();
    const { PLAYING, PAUSED, ENDED } = window.YT.PlayerState;
    if (![PLAYING, PAUSED, ENDED].includes(state)) return;

    hasStartedRef.current = true;
    setHasStarted(true);
    setIsPlaying(state === PLAYING);
  }, [pathname, isInline, currentTrack]);

  useEffect(() => {
    if (!isInline || !isPlayerClosed || !currentTrack) return;
    setIsPlayerClosed(false);
    const videoId = currentTrack.videoId;
    window.requestAnimationFrame(() => playerRef.current?.cueVideoById(videoId));
  }, [isInline, isPlayerClosed, currentTrack]);

  useEffect(() => {
    if (!isInline) {
      setInlineBounds(null);
      return undefined;
    }

    let measureFrame = null;
    const updateBounds = () => {
      if (measureFrame) return;
      measureFrame = window.requestAnimationFrame(() => {
        measureFrame = null;
      const frame = document.getElementById('album-video-frame');
      if (!frame) return;
      const rect = frame.getBoundingClientRect();
      setInlineBounds((current) => (
        current
        && current.left === rect.left
        && current.top === rect.top
        && current.width === rect.width
        && current.height === rect.height
          ? current
          : { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
      ));
      });
    };

    const frame = document.getElementById('album-video-frame');
    const resizeObserver = frame && 'ResizeObserver' in window
      ? new ResizeObserver(updateBounds)
      : null;
    if (frame) resizeObserver?.observe(frame);
    updateBounds();
    const initialMeasure = window.setTimeout(updateBounds, 0);
    window.addEventListener('resize', updateBounds);
    window.addEventListener('scroll', updateBounds, true);
    return () => {
      resizeObserver?.disconnect();
      window.clearTimeout(initialMeasure);
      if (measureFrame) window.cancelAnimationFrame(measureFrame);
      window.removeEventListener('resize', updateBounds);
      window.removeEventListener('scroll', updateBounds, true);
    };
  }, [isInline, currentTrack?.releaseId]);

  const seekTo = (event) => {
    const nextTime = Number(event.currentTarget.value);
    playerRef.current?.seekTo(nextTime, true);
    setProgress((current) => ({ ...current, current: nextTime }));
  };
  const showInlinePlayer = isInline && inlineBounds && !isMinimized && !isPlayerClosed;
  const showMiniPlayer = !isInline && hasStarted && currentTrack && !isMinimized && !isPlayerClosed;
  const showMinimizedPlayer = isMinimized && hasStarted && currentTrack && !isPlayerClosed;
  const rootStyle = showInlinePlayer
    ? {
      '--player-accent': currentTrack?.accentColor || '#31b6c5',
      left: `${inlineBounds.left}px`,
      top: `${inlineBounds.top}px`,
      width: `${inlineBounds.width}px`,
      height: `${inlineBounds.height}px`,
    }
    : { '--player-accent': currentTrack?.accentColor || '#31b6c5' };
  const contextValue = useMemo(() => ({
    registerAlbum,
    selectTrack,
    minimizePlayer,
    currentTrack,
  }), [registerAlbum, selectTrack, minimizePlayer, currentTrack]);

  return (
    <AlbumVideoPlayerContext.Provider value={contextValue}>
      {children}
      {createPortal(
        <div
          className={`youtube-global-player${showMiniPlayer ? ' is-mini' : ''}${showInlinePlayer ? ' is-inline' : ''}${!showInlinePlayer && !showMiniPlayer ? ' is-hidden' : ''}`}
          style={rootStyle}
        >
          <div className="youtube-global-player-video" ref={playerHostRef} />
          {showInlinePlayer && (
            <div className="youtube-global-player-inline-actions">
              <button
                type="button"
                onClick={minimizePlayer}
                aria-label="Minimizar player"
                title="Minimizar"
              >
                −
              </button>
            </div>
          )}
          {showMiniPlayer && (
            <div className="youtube-global-player-controls">
              <div className="youtube-global-player-toolbar">
                <div className="youtube-global-player-track">
                  <img src={currentTrack.coverUrl || imagePlaceholder} alt="" />
                  <span>
                    <strong>{currentTrack.title}</strong>
                    <small>{currentTrack.artistName} · {currentTrack.releaseTitle}</small>
                    {countdown > 0 && <small className="youtube-global-player-countdown">Próximo clipe em {countdown}s</small>}
                  </span>
                </div>
                <div className="youtube-global-player-window-actions">
                  <button type="button" onClick={() => setIsMinimized(true)} aria-label="Minimizar player" title="Minimizar">−</button>
                  <button type="button" onClick={closePlayer} aria-label="Fechar player" title="Fechar">×</button>
                </div>
              </div>
              <input
                className="youtube-global-player-progress"
                type="range"
                min="0"
                max={Math.max(progress.duration, 1)}
                step="1"
                value={Math.min(progress.current, progress.duration || 0)}
                onChange={seekTo}
                aria-label="Posição do clipe"
              />
              <div className="youtube-global-player-actions">
                <button type="button" onClick={() => advanceTrack(-1)} disabled={currentIndex === 0} aria-label="Clipe anterior">⏮</button>
                <button type="button" onClick={togglePlayback} aria-label={isPlaying ? 'Pausar clipe' : 'Reproduzir clipe'}>
                  {isPlaying ? '⏸' : '▶'}
                </button>
                <button type="button" onClick={() => advanceTrack(1)} disabled={currentIndex >= queue.length - 1} aria-label="Próximo clipe">⏭</button>
              </div>
              {playerError && <p role="alert">{playerError}</p>}
            </div>
          )}
          {showInlinePlayer && playerError && (
            <p className="youtube-global-player-inline-error" role="alert">{playerError}</p>
          )}
        </div>,
        document.body
      )}
      {showMinimizedPlayer && createPortal(
        <div
          className="youtube-minimized-player"
          style={{ '--player-accent': currentTrack.accentColor || '#31b6c5' }}
        >
          <img src={currentTrack.coverUrl || imagePlaceholder} alt="" />
          <span>
            <strong>{currentTrack.title}</strong>
            <small>{isPlaying ? 'Reproduzindo' : 'Player minimizado'}</small>
          </span>
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            aria-label="Restaurar player"
            title="Restaurar player"
          >
            ▶
          </button>
          <button type="button" onClick={closePlayer} aria-label="Fechar player" title="Fechar">
            ×
          </button>
        </div>,
        document.body
      )}
    </AlbumVideoPlayerContext.Provider>
  );
}

function AccountAccessGate({ children }) {
  const { user } = useAuth();
  if (!user?.is_suspended) return children;

  return (
    <section className="suspended-account-page glass-panel">
      <span className="suspended-account-icon" aria-hidden="true">!</span>
      <p className="eyebrow">Acesso limitado</p>
      <h1>Seu perfil está oculto</h1>
      <p>Abra as notificações no topo da página para ver o aviso da equipe. Enquanto isso, o restante da conta ficará indisponível.</p>
    </section>
  );
}

function NavGlyph({ name }) {
  const paths = {
    home: 'M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z M9 21v-7h6v7',
    explore: 'M10.8 18.6a7.8 7.8 0 1 1 5.5-2.3 M16.5 16.5 21 21',
    artists: 'M9 18V5l12-2v13 M9 18a3 3 0 1 1-3-3c1.7 0 3 1.3 3 3Zm12-2a3 3 0 1 1-3-3c1.7 0 3 1.3 3 3Z',
    settings: 'M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 8h4',
    profile: 'M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    social: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.5m2 3a4 4 0 0 1 2 3.5v1',
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

function ChatNavLink({ user }) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadUnreadCount = async () => {
      try {
        const response = await api.get('/messages/unread-count');
        if (active) setUnreadCount(Number(response.data.unread_count || 0));
      } catch (error) {
        if (active) console.error('Unable to load unread message count:', error);
      }
    };

    void loadUnreadCount();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadUnreadCount();
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user.id]);

  return (
    <NavLink
      to="/chat"
      className="chat-nav-trigger"
      aria-label={unreadCount ? `Conversas, ${unreadCount} mensagens não lidas` : 'Conversas'}
      title="Conversas"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.5 11.5a8 8 0 0 1-8 8H6l-3 2v-5.5a8 8 0 1 1 17.5-4.5Z" />
        <path d="M8 11h8M8 14.5h5" />
      </svg>
      {unreadCount > 0 && <span className="chat-nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </NavLink>
  );
}

function Sidebar() {
  const { user } = useAuth();
  if (user?.is_suspended) return null;

  const items = [
    { to: '/', label: 'Início', icon: 'home', end: true },
    { to: '/explore', label: 'Explorar', icon: 'explore' },
    { to: '/artists', label: 'Artistas', icon: 'artists' },
    ...(user ? [{ to: '/social', label: 'Social', icon: 'social' }] : []),
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Gerenciar', icon: 'settings' }] : []),
    ...(user ? [{ to: `/profile/${user.id}`, label: 'Perfil', icon: 'profile' }] : []),
  ];

  return (
    <aside className="side-dock" aria-label="Navegação principal">
      <nav className="side-dock-links">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `side-dock-link${isActive ? ' is-active' : ''}`}
            title={item.label}
          >
            <NavGlyph name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => (
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
  ));
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [helpMessage, setHelpMessage] = useState('');
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!isHelpOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsHelpOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHelpOpen]);

  const handleInstall = async () => {
    if (!installPrompt) {
      setIsHelpOpen(true);
      return;
    }

    const prompt = installPrompt;
    setInstallPrompt(null);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      } else {
        setIsHelpOpen(true);
      }
    } catch (error) {
      console.error('Não foi possível abrir a instalação do app.', error);
      setHelpMessage('Não foi possível abrir a instalação automática. Use as instruções abaixo para adicionar o site à tela inicial.');
      setIsHelpOpen(true);
    }
  };

  if (isInstalled) return null;

  return (
    <>
      <button type="button" className="theme-toggle" onClick={handleInstall} aria-label="Adicionar AeroMusic à tela inicial" title="Adicionar AeroMusic à tela inicial">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="3" width="14" height="18" rx="2.5" />
          <path d="M12 7v7m-3-3 3 3 3-3M10 18h4" />
        </svg>
      </button>
      {isHelpOpen && createPortal(
        <div className="install-help-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsHelpOpen(false);
        }}>
          <section className="install-help-modal" role="dialog" aria-modal="true" aria-labelledby="install-help-title">
            <button type="button" className="install-help-close" aria-label="Fechar instruções" onClick={() => setIsHelpOpen(false)}>×</button>
            <span className="install-help-eyebrow">AeroMusic no seu celular</span>
            <h2 id="install-help-title">Adicionar à tela inicial</h2>
            {helpMessage && <p role="status">{helpMessage}</p>}
            {isIOS ? (
              <ol>
                <li>Toque no botão <strong>Compartilhar</strong> do Safari.</li>
                <li>Escolha <strong>Adicionar à Tela de Início</strong>.</li>
                <li>Toque em <strong>Adicionar</strong> para concluir.</li>
              </ol>
            ) : isAndroid ? (
              <ol>
                <li>Abra o menu do navegador (⋮).</li>
                <li>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
                <li>Confirme para criar o atalho do AeroMusic.</li>
              </ol>
            ) : (
              <ol>
                <li>Abra o menu do navegador.</li>
                <li>Escolha <strong>Instalar AeroMusic</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
              </ol>
            )}
            <button type="button" className="install-help-done" onClick={() => setIsHelpOpen(false)}>Entendi</button>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}

function Navbar({ theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isTopbarHidden, setIsTopbarHidden] = useState(false);
  const lastScrollY = useRef(0);
  const scrollFrameRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      if (scrollFrameRef.current) return;
      scrollFrameRef.current = window.requestAnimationFrame(() => {
        scrollFrameRef.current = null;
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY.current && currentScrollY > 60) {
        setIsTopbarHidden(true);
      } else if (currentScrollY < lastScrollY.current) {
        setIsTopbarHidden(false);
      }
      lastScrollY.current = currentScrollY > 0 ? currentScrollY : 0;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollFrameRef.current) window.cancelAnimationFrame(scrollFrameRef.current);
    };
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return undefined;
    }

    let active = true;
    const fetchSearch = async () => {
      try {
        const [artistsRes, releasesRes] = await Promise.all([api.get('/artists'), api.get('/releases')]);
        const matches = [...artistsRes.data, ...releasesRes.data]
          .filter((item) => (item.name || item.title || '').toLowerCase().includes(query.toLowerCase()))
          .slice(0, 6);
        if (active) setResults(matches);
      } catch (error) {
        if (active) setResults([]);
      }
    };

    const timer = setTimeout(fetchSearch, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <header className={`topbar glass-panel${isTopbarHidden ? ' topbar-hidden' : ''}${user?.is_suspended ? ' is-account-suspended' : ''}`}>
      <div className="brand-wrap">
        <Link to="/" className="brand">AEROMUSIC</Link>
      </div>

      {!user?.is_suspended && (
        <div className="search-wrap">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisar artistas ou lançamentos" />
          {results.length > 0 && (
            <div className="search-results">
              {results.map((item) => (
                <Link key={item.id + (item.name || item.title)} to={item.name ? `/artists/${item.id}` : `/releases/${item.id}`} onClick={() => setQuery('')}>
                  {item.name || item.title}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="topbar-account">
        <InstallAppButton />
        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={`Ativar modo ${theme === 'dark' ? 'claro' : 'escuro'}`}
          aria-pressed={theme === 'light'}
          title={`Ativar modo ${theme === 'dark' ? 'claro' : 'escuro'}`}
        >
          {theme === 'dark' ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z" />
            </svg>
          )}
        </button>
        {user ? (
          <>
            {!user.is_suspended && <ChatNavLink user={user} />}
            <NotificationCenter />
            {user.is_suspended ? (
              <span className="account-link">
                <img
                  className="account-avatar"
                  src={user.avatar_url || imagePlaceholder}
                  onError={(event) => handleImageError(event, imagePlaceholder)}
                  alt={user.full_name || user.username || 'Foto do perfil'}
                />
              </span>
            ) : (
              <NavLink
                to={`/profile/${user.id}`}
                className="account-link"
                title="Abrir perfil"
              >
                <img
                  className="account-avatar"
                  src={user.avatar_url || imagePlaceholder}
                  onError={(event) => handleImageError(event, imagePlaceholder)}
                  alt={user.full_name || user.username || 'Foto do perfil'}
                />
              </NavLink>
            )}
            <button className="logout-btn" onClick={logout}>Sair</button>
          </>
        ) : (
          <NavLink to="/auth" className="login-pill">Entrar</NavLink>
        )}
      </div>
    </header>
  );
}

function NotificationCenter() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const popoverRef = useRef(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAllAsRead, setIsMarkingAllAsRead] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState('all');

  const loadNotifications = useCallback(async (showLoading = false) => {
    if (showLoading) setIsLoading(true);
    try {
      const response = await api.get('/notifications');
      setNotifications(response.data.notifications || []);
      setUnreadCount(Number(response.data.unread_count || 0));
      if (typeof response.data.account_suspended === 'boolean') {
        updateUser({ is_suspended: response.data.account_suspended });
      }
      setError('');
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.response?.data?.error || 'Não foi possível carregar as notificações.');
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [updateUser]);

  useEffect(() => {
    if (!user) return undefined;
    void loadNotifications(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadNotifications();
    }, 60000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void loadNotifications();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [user?.id, loadNotifications]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const keepPopoverInViewport = () => {
      const popover = popoverRef.current;
      if (!popover) return;

      popover.style.removeProperty('--notification-popover-shift');
      const bounds = popover.getBoundingClientRect();
      const viewportPadding = 12;
      const horizontalShift = bounds.left < viewportPadding
        ? viewportPadding - bounds.left
        : bounds.right > window.innerWidth - viewportPadding
          ? window.innerWidth - viewportPadding - bounds.right
          : 0;
      popover.style.setProperty('--notification-popover-shift', `${horizontalShift}px`);
    };

    keepPopoverInViewport();
    window.addEventListener('resize', keepPopoverInViewport);
    return () => window.removeEventListener('resize', keepPopoverInViewport);
  }, [isOpen]);

  const markAllAsRead = async () => {
    if (isMarkingAllAsRead || unreadCount === 0) return;
    setIsMarkingAllAsRead(true);
    try {
      await api.post('/notifications/read-all');
      setNotifications((current) => current.map((notification) => ({ ...notification, read_status: 1 })));
      setUnreadCount(0);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível marcar as notificações como lidas.');
    } finally {
      setIsMarkingAllAsRead(false);
    }
  };

  const openNotification = async (notification) => {
    if (!notification.read_status) {
      try {
        await api.post(`/notifications/${notification.id}/read`);
        setNotifications((current) => current.map((item) => (
          item.id === notification.id ? { ...item, read_status: 1 } : item
        )));
        setUnreadCount((count) => Math.max(0, count - 1));
        setError('');
      } catch (requestError) {
        setError(requestError.response?.data?.error || 'Não foi possível atualizar esta notificação.');
        return;
      }
    }

    setIsOpen(false);
    if (notification.link_url) navigate(notification.link_url);
  };

  const respondToPlaylistInvite = async (notification, decision) => {
    try {
      const response = await api.post(`/notifications/${notification.id}/playlist-invite`, { decision });
      const resolvedStatus = response.data.status;
      setNotifications((current) => current.map((item) => (
        item.id === notification.id
          ? {
            ...item,
            read_status: 1,
            playlist_invite_status: resolvedStatus,
            message: resolvedStatus === 'ACCEPTED'
              ? `Você aceitou o convite para colaborar na playlist “${response.data.playlist_name || item.playlist_name}”.`
              : `Você recusou o convite para colaborar na playlist “${response.data.playlist_name || item.playlist_name}”.`,
          }
          : item
      )));
      if (!notification.read_status) setUnreadCount((count) => Math.max(0, count - 1));
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível responder ao convite.');
    }
  };

  const visibleNotifications = notificationFilter === 'unread'
    ? notifications.filter((notification) => !notification.read_status)
    : notifications;

  const getNotificationIcon = (type) => {
    if (type === 'USER_FOLLOW') return '♙';
    if (type === 'REVIEW_LIKE') return '♥';
    if (type === 'NEW_RELEASE') return '♫';
    if (type === 'REVIEW_REMOVED') return '×';
    if (type === 'ACCOUNT_SUSPENDED') return '!';
    if (type === 'ACCOUNT_RESTORED') return '✓';
    if (type === 'PLAYLIST_INVITE') return '♫';
    return '•';
  };

  return (
    <div className="notification-center" ref={rootRef}>
      <button
        type="button"
        className="notification-trigger"
        aria-label={unreadCount ? `Notificações, ${unreadCount} não lidas` : 'Notificações'}
        aria-expanded={isOpen}
        aria-controls="notification-popover"
        onClick={() => {
          setIsOpen((open) => !open);
          if (!isOpen) void loadNotifications();
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {isOpen && (
        <section ref={popoverRef} className="notification-popover" id="notification-popover" aria-label="Notificações" aria-busy={isLoading}>
          <header className="notification-popover-header">
            <div>
              <strong>Notificações</strong>
              <small>{unreadCount ? `${unreadCount} não lida${unreadCount === 1 ? '' : 's'}` : 'Tudo em dia'}</small>
            </div>
            <div className="notification-header-actions">
              <button type="button" className="notification-refresh" onClick={() => void loadNotifications(true)} aria-label="Atualizar notificações" title="Atualizar" disabled={isLoading}>
                ↻
              </button>
              {unreadCount > 0 && (
                <button type="button" className="notification-mark-all" onClick={markAllAsRead} disabled={isMarkingAllAsRead}>
                  {isMarkingAllAsRead ? 'Salvando…' : 'Marcar todas como lidas'}
                </button>
              )}
            </div>
          </header>
          <div className="notification-filters" role="group" aria-label="Filtrar notificações">
            <button type="button" aria-pressed={notificationFilter === 'all'} className={notificationFilter === 'all' ? 'is-selected' : ''} onClick={() => setNotificationFilter('all')}>
              Todas
            </button>
            <button type="button" aria-pressed={notificationFilter === 'unread'} className={notificationFilter === 'unread' ? 'is-selected' : ''} onClick={() => setNotificationFilter('unread')}>
              Não lidas{unreadCount > 0 ? ` · ${unreadCount}` : ''}
            </button>
          </div>
          {error && (
            <div className="notification-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => void loadNotifications(true)}>Tentar novamente</button>
            </div>
          )}
          {isLoading && !notifications.length ? (
            <p className="notification-empty" role="status">Carregando notificações…</p>
          ) : visibleNotifications.length ? (
            <div className="notification-list">
              {visibleNotifications.map((notification) => (
                <article
                  key={notification.id}
                  className={`notification-item${notification.read_status ? '' : ' is-unread'}`}
                >
                  <button
                    type="button"
                    className="notification-item-main"
                    onClick={() => void openNotification(notification)}
                  >
                    <span className={`notification-icon is-${String(notification.type || 'general').toLowerCase()}`} aria-hidden="true">
                      {getNotificationIcon(notification.type)}
                    </span>
                    <span className="notification-copy">
                      {notification.type === 'PLAYLIST_INVITE' && notification.playlist_invite_status === 'PENDING' ? (
                        <span>
                          <strong>{notification.actor_full_name || notification.actor_username || 'Alguém'}</strong>{' convidou você para colaborar na playlist '}
                          <strong>“{notification.playlist_name || 'playlist compartilhada'}”</strong>.
                        </span>
                      ) : (
                        <span>{notification.message}</span>
                      )}
                      <small>{formatFeedDate(notification.created_at)}</small>
                    </span>
                    {!notification.read_status && <span className="notification-unread-dot" aria-label="Não lida" />}
                  </button>
                  {notification.type === 'PLAYLIST_INVITE' && notification.playlist_invite_status === 'PENDING' && (
                    <div className="notification-invite-actions">
                      <button type="button" className="notification-invite-accept" onClick={() => void respondToPlaylistInvite(notification, 'accept')}>Aceitar</button>
                      <button type="button" className="notification-invite-decline" onClick={() => void respondToPlaylistInvite(notification, 'decline')}>Recusar</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : !error ? (
            <p className="notification-empty">
              {notificationFilter === 'unread'
                ? 'Você leu todas as notificações.'
                : 'Você ainda não tem notificações.'}
            </p>
          ) : null}
        </section>
      )}
    </div>
  );
}

function FeaturedCarousel({ slides, user }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoplayPaused, setIsAutoplayPaused] = useState(false);
  const [isPointerOver, setIsPointerOver] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [isDocumentVisible, setIsDocumentVisible] = useState(true);
  const pointerStartX = useRef(null);
  const shouldPauseAutoplay = isAutoplayPaused || isPointerOver || hasFocus || !isDocumentVisible;

  useEffect(() => {
    setActiveIndex((current) => (slides.length ? current % slides.length : 0));
  }, [slides.length]);

  useEffect(() => {
    const updateVisibility = () => setIsDocumentVisible(document.visibilityState === 'visible');
    updateVisibility();
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  useEffect(() => {
    if (slides.length < 2 || shouldPauseAutoplay) return undefined;
    const timeoutId = window.setTimeout(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 5000);
    return () => window.clearTimeout(timeoutId);
  }, [activeIndex, shouldPauseAutoplay, slides.length]);

  if (!slides.length) return null;

  const normalizedIndex = activeIndex % slides.length;
  const activeSlide = slides[normalizedIndex];
  const moveSlide = (direction) => {
    setActiveIndex((current) => (current + direction + slides.length) % slides.length);
  };
  const handlePointerDown = (event) => {
    if (event.target.closest?.('button, a')) return;
    pointerStartX.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePointerUp = (event) => {
    if (pointerStartX.current == null) return;
    const swipeDistance = event.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(swipeDistance) >= 45) moveSlide(swipeDistance < 0 ? 1 : -1);
  };

  return (
    <section
      className="home-featured-carousel"
      aria-label="Álbuns em destaque"
      aria-roledescription="carrossel"
      style={{ '--release-accent': activeSlide.accent_color || activeSlide.artist_accent_color || '#31b6c5' }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => { pointerStartX.current = null; }}
      onPointerEnter={() => setIsPointerOver(true)}
      onPointerLeave={() => setIsPointerOver(false)}
      onFocusCapture={(event) => setHasFocus(!event.target.closest('.home-featured-autoplay'))}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setHasFocus(false);
        } else {
          setHasFocus(!event.relatedTarget.closest('.home-featured-autoplay'));
        }
      }}
    >
      <article
        className="home-featured-slide"
        key={activeSlide.id}
      >
        <img
          className="home-featured-banner"
          src={activeSlide.banner_url || activeSlide.cover_url || getReleaseFallbackImage(activeSlide)}
          onError={(event) => handleImageError(event, activeSlide.cover_url || getReleaseFallbackImage(activeSlide))}
          alt=""
        />
        <div className="home-featured-shade" />
        <div className="home-featured-copy">
          <p className="eyebrow">
            Em destaque · {[activeSlide.artist_name, ...(activeSlide.featured_artists || []).map((artist) => artist.name)].filter(Boolean).join(' feat. ')}
          </p>
          <h2>{activeSlide.title}</h2>
          <p>{activeSlide.description}</p>
          <Link
            to={user ? `/releases/${activeSlide.release_id}?review=1` : '/auth'}
            className="home-featured-cta"
          >
            Avalie já! <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </article>
      {slides.length > 1 && (
        <>
          <button
            type="button"
            className="home-featured-autoplay"
            aria-label={isAutoplayPaused ? 'Ativar rotação automática' : 'Pausar rotação automática'}
            aria-pressed={isAutoplayPaused}
            onClick={() => setIsAutoplayPaused((paused) => !paused)}
          >
            <span aria-hidden="true">{isAutoplayPaused ? '▶' : 'Ⅱ'}</span>
          </button>
          <button
            type="button"
            className="home-featured-arrow is-previous"
            aria-label="Destaque anterior"
            onClick={() => moveSlide(-1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 18 9 12 15 6" />
            </svg>
          </button>
          <button
            type="button"
            className="home-featured-arrow is-next"
            aria-label="Próximo destaque"
            onClick={() => moveSlide(1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 18 9 12 15 6" />
            </svg>
          </button>
          <div className="home-featured-indicators" aria-label="Selecionar destaque">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                className={index === normalizedIndex ? 'is-active' : ''}
                aria-label={`Mostrar destaque ${index + 1}: ${slide.title}`}
                aria-pressed={index === normalizedIndex}
                onClick={() => setActiveIndex(index)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function LazyMount({ children, minHeight = 120 }) {
  const containerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        } else {
          setIsVisible(false);
        }
      });
    }, { rootMargin: '800px 0px' });

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="lazy-render"
      style={{ '--lazy-min-height': `${minHeight}px` }}
    >
      {isVisible ? children : <div className="lazy-render-placeholder" aria-hidden="true" />}
    </div>
  );
}

function HomePage() {
  const { user } = useAuth();
  const [followingReviews, setFollowingReviews] = useState([]);
  const [generalReviews, setGeneralReviews] = useState([]);
  const [feedMode, setFeedMode] = useState('following');
  const [homeSection, setHomeSection] = useState('feed');
  const [featuredSlides, setFeaturedSlides] = useState([]);
  const [recentReleases, setRecentReleases] = useState([]);
  const [feedQuery, setFeedQuery] = useState('');
  const [feedRatingFilter, setFeedRatingFilter] = useState('all');
  const [recentReleaseTypeFilter, setRecentReleaseTypeFilter] = useState('Todos');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');

    api.get('/home-feed')
      .then((response) => {
        if (!active) return;
        setFollowingReviews(response.data.following_reviews || []);
        setGeneralReviews(response.data.general_reviews || []);
        setFeaturedSlides(response.data.featured_slides || []);
        setRecentReleases(response.data.recent_releases || []);
      })
      .catch((requestError) => {
        if (active) {
          setFollowingReviews([]);
          setGeneralReviews([]);
          setFeaturedSlides([]);
          setRecentReleases([]);
          setError(requestError.response?.data?.error || 'Não foi possível carregar seu feed.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    const desktopBreakpoint = window.matchMedia('(min-width: 901px)');
    const resetHomeSection = (event) => {
      if (event.matches) setHomeSection('feed');
    };

    desktopBreakpoint.addEventListener('change', resetHomeSection);
    return () => desktopBreakpoint.removeEventListener('change', resetHomeSection);
  }, []);

  const handleReviewLikeChange = (reviewId, liked, likeCount) => {
    setFollowingReviews((current) => current.map((review) => (
      review.id === reviewId ? { ...review, liked_by_user: liked, like_count: likeCount } : review
    )));
    setGeneralReviews((current) => current.map((review) => (
      review.id === reviewId ? { ...review, liked_by_user: liked, like_count: likeCount } : review
    )));
  };

  const handleReviewUpdated = (updatedReview) => {
    const updateList = (current) => current.map((review) => (
      String(review.id) === String(updatedReview.id) ? updatedReview : review
    ));
    setFollowingReviews(updateList);
    setGeneralReviews(updateList);
  };

  const handleReviewDeleted = (reviewId) => {
    setFollowingReviews((current) => current.filter((review) => String(review.id) !== String(reviewId)));
    setGeneralReviews((current) => current.filter((review) => String(review.id) !== String(reviewId)));
  };

  const normalizedFeedQuery = normalizeGenre(feedQuery);
  const selectedFeedReviews = user
    ? (feedMode === 'following' ? followingReviews : generalReviews)
    : generalReviews;
  const visibleReviews = selectedFeedReviews
    .filter((review) => (
      (!normalizedFeedQuery || normalizeGenre(`${review.full_name} ${review.username} ${review.release_title} ${review.artist_name} ${review.review_text}`).includes(normalizedFeedQuery))
      && (feedRatingFilter === 'all' || Number(review.rating || 0) >= Number(feedRatingFilter))
    ))
    .sort((first, second) => String(second.created_at).localeCompare(String(first.created_at)));
  const visibleRecentReleases = recentReleases.filter((release) => (
    recentReleaseTypeFilter === 'Todos' || release.release_type === recentReleaseTypeFilter
  ));

  return (
    <div className={`home-page${homeSection === 'discover' ? ' is-discover-active' : ''}`}>
      <section className="home-feed-column">
        <FeaturedCarousel slides={featuredSlides} user={user} />
        <header className="home-feed-heading">
          <div>
            <p className="eyebrow">{homeSection === 'discover' ? 'Descobertas musicais' : 'Música compartilhada'}</p>
            <h1>{homeSection === 'discover' ? 'Descubra' : 'Seu feed'}</h1>
            <p>{homeSection === 'discover'
              ? 'Lançamentos recentes e novidades para ouvir.'
              : user
                ? (feedMode === 'following' ? 'Resenhas de quem você segue.' : 'Todas as resenhas da comunidade.')
                : 'Descubra o que as pessoas estão ouvindo.'}
            </p>
          </div>
          {/* <Link to={user ? '/social' : '/auth'} className="home-network-link">
            {user ? 'Encontrar pessoas' : 'Entrar'}
            <span aria-hidden="true">↗</span>
          </Link> */}
        </header>

        {/* <Link to="/explore" className="home-review-prompt glass-panel">
          <span className="home-review-prompt-icon" aria-hidden="true">✎</span>
          <span>
            <strong>O que você achou do último álbum que ouviu?</strong>
            <small>Escolha um lançamento e publique sua resenha</small>
          </span>
          <span className="home-review-prompt-arrow" aria-hidden="true">↗</span>
        </Link> */}

        <section className="home-social-feed" aria-labelledby="home-feed-title">
          {/* <div className="home-feed-section-heading">
            <div>
              <p className="eyebrow">Comunidade musical</p>
              <h2 id="home-feed-title">Resenhas</h2>
            </div>
            {!isLoading && (
            <span>
              {visibleReviews.length === selectedFeedReviews.length
                ? `${selectedFeedReviews.length} ${selectedFeedReviews.length === 1 ? 'resenha' : 'resenhas'}`
                : `${visibleReviews.length} de ${selectedFeedReviews.length} resenhas`}
            </span>
          )}
          </div> */}

          <div className="listing-filters home-feed-filters">
            <input
              type="search"
              value={feedQuery}
              onChange={(event) => setFeedQuery(event.target.value)}
              placeholder="Buscar por pessoa, artista ou lançamento"
              aria-label="Buscar resenhas do feed"
            />
            <select aria-label="Filtrar resenhas por nota" value={feedRatingFilter} onChange={(event) => setFeedRatingFilter(event.target.value)}>
              <option value="all">Todas as notas</option>
              <option value="8">Nota 8 ou mais</option>
              <option value="5">Nota 5 ou mais</option>
            </select>
          </div>

          <div
            className={`home-feed-tabs${user ? ' has-following' : ' is-mobile-only'}`}
            role="tablist"
            aria-label="Seções da página inicial"
          >
            {user && (
              <button
                type="button"
                role="tab"
                aria-selected={homeSection === 'feed' && feedMode === 'following'}
                className={homeSection === 'feed' && feedMode === 'following' ? 'is-active' : ''}
                onClick={() => {
                  setFeedMode('following');
                  setHomeSection('feed');
                }}
              >
                Seguindo
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={homeSection === 'feed' && (!user || feedMode === 'general')}
              className={homeSection === 'feed' && (!user || feedMode === 'general') ? 'is-active' : ''}
              onClick={() => {
                setFeedMode('general');
                setHomeSection('feed');
              }}
            >
              Para você
            </button>
            <button
              type="button"
              role="tab"
              className={`home-discover-tab${homeSection === 'discover' ? ' is-active' : ''}`}
              aria-selected={homeSection === 'discover'}
              onClick={() => setHomeSection('discover')}
            >
              Descubra
            </button>
          </div>

          {error && <p className="error-text" role="alert">{error}</p>}
          {isLoading ? (
            <div className="home-feed-loading glass-panel" aria-live="polite">Carregando seu feed…</div>
          ) : visibleReviews.length ? (
            <div className="home-review-list">
              {visibleReviews.map((review) => {
  const accentColor =
    review.release_accent_color ||
    review.accent_color ||
    review.artist_accent_color ||
    getArtistAccentColor({
      name: review.artist_name,
      primary_genre: review.release_genre,
    });

  return (
    <LazyMount key={review.id} minHeight={260}>
      <article
        className="home-review-card glass-panel"
        style={{ "--review-accent": accentColor, "--release-accent": accentColor }}
      >
      <header className="home-review-author-row">
        <Link to={`/profile/${review.user_id}`} className="home-review-author">
          <img
            src={review.avatar_url || imagePlaceholder}
            onError={(event) => handleImageError(event, imagePlaceholder)}
            alt=""
          />
          <span>
            <strong>{review.full_name || review.username}</strong>
            <small>@{review.username} · {formatFeedDate(review.created_at)}</small>
          </span>
        </Link>
        <RatingBadge value={review.rating} />
      </header>

      <Link
        to={`/releases/${review.release_id}`}
        className="home-review-release"
      >
        <img
          src={review.release_cover || imagePlaceholder}
          onError={(event) => handleImageError(event, imagePlaceholder)}
          alt=""
        />
        <span>
          <small>RESENHA DE</small>
          <strong>{review.release_title}</strong>
          <span>{review.artist_name}</span>
        </span>
        <span className="home-review-release-arrow" aria-hidden="true">↗</span>
      </Link>

      {review.review_text ? (
        <p className="home-review-text">{review.review_text}</p>
      ) : (
        <p className="home-review-text is-empty">Compartilhou uma nota para este lançamento.</p>
      )}
      {review.gif_url && <ReviewGif src={review.gif_url} />}

      <footer className="home-review-actions">
        <ReviewLikeButton
          review={review}
          user={user}
          onChange={(liked, likeCount) => handleReviewLikeChange(review.id, liked, likeCount)}
        />
        <ReviewComments review={review} user={user} />
        <ShareReviewButton review={review} user={user} />
        {user && Number(user.id) === Number(review.user_id) && (
          <ReviewExtraActions>
            <ReviewOwnerActions
              review={review}
              user={user}
              onUpdated={handleReviewUpdated}
              onDeleted={handleReviewDeleted}
            />
          </ReviewExtraActions>
        )}
      </footer>
      </article>
    </LazyMount>
  );
})}
            </div>
          ) : (
            <div className="home-feed-empty glass-panel">
              <span className="home-empty-mark" aria-hidden="true">♫</span>
              <h3>{user ? 'Seu feed está começando' : 'Ainda não há resenhas por aqui'}</h3>
              <p>{user
                ? 'Siga pessoas ou salve lançamentos para ver novas resenhas neste espaço.'
                : 'Entre para acompanhar pessoas e guardar os lançamentos que você curte.'}
              </p>
              <Link to={user ? '/social' : '/auth'} className="secondary-btn">
                {user ? 'Descobrir pessoas' : 'Entrar no AeroMusic'}
              </Link>
            </div>
          )}
        </section>
      </section>

      <aside className="home-right-rail" aria-label="Descobertas musicais">
        <section className="home-recent-panel glass-panel">
          <header className="home-recent-heading">
            <div>
              <p className="eyebrow">Descubra música nova</p>
              <h2>Lançamentos recentes</h2>
            </div>
            <span className="home-recent-window">Últimos 2 meses</span>
          </header>

          <select
            className="home-recent-type-filter"
            aria-label="Filtrar lançamentos recentes por tipo"
            value={recentReleaseTypeFilter}
            onChange={(event) => setRecentReleaseTypeFilter(event.target.value)}
          >
            <option>Todos</option>
            <option>Album</option>
            <option>EP</option>
            <option>Single</option>
          </select>

          {visibleRecentReleases.length ? (
            <div className="home-recent-list">
              {visibleRecentReleases.map((release) => (
                <Link
                  key={release.id}
                  to={`/releases/${release.id}`}
                  className="home-recent-release"
                  style={{ '--release-accent': release.accent_color || release.artist_accent_color || '#31b6c5' }}
                >
                  <img src={release.cover_url || getReleaseFallbackImage(release)} onError={(event) => handleImageError(event, getReleaseFallbackImage(release))} alt="" />
                  <span>
                    <small>{release.release_type} · {formatFeedDate(release.release_date)}</small>
                    <strong>{release.title}</strong>
                    <span>{[release.artist_name, ...(release.featured_artists || []).map((artist) => artist.name)].filter(Boolean).join(' feat. ')}</span>
                  </span>
                  <span className="home-recent-arrow" aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          ) : !isLoading && recentReleases.length ? (
            <p className="home-recent-empty">Nenhum lançamento deste tipo.</p>
          ) : !isLoading ? (
            <p className="home-recent-empty">Nenhum lançamento nos últimos dois meses.</p>
          ) : (
            <p className="home-recent-empty">Buscando novidades…</p>
          )}

          <Link to="/explore" className="home-explore-link">Explorar catálogo <span aria-hidden="true">→</span></Link>
        </section>

        <section className="home-social-note glass-panel">
          <span aria-hidden="true">✦</span>
          <p>As resenhas do seu feed vêm das pessoas que você segue e dos álbuns que você salvou.</p>
          {user && <Link to="/social">Monte seu círculo musical <span aria-hidden="true">→</span></Link>}
        </section>
      </aside>
    </div>
  );
}

function ExplorePage() {
  const [data, setData] = useState({ featured: [], recent: [], releases: [], artists: [], reviews: [] });
  const [selectedGenre, setSelectedGenre] = useState('Todos');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [releaseTypeFilter, setReleaseTypeFilter] = useState('Todos');
  const [releaseSort, setReleaseSort] = useState('newest');
  const [genreOptions, setGenreOptions] = useState(MUSIC_GENRES);
  const [canScrollGenres, setCanScrollGenres] = useState(false);
  const genreTrackRef = useRef(null);
  const genreDragRef = useRef({ startX: 0, startScrollLeft: 0, isDragging: false, didDrag: false });

  useEffect(() => {
    api.get('/explore').then((res) => setData(res.data)).catch(console.error);
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/genres')
      .then((response) => {
        if (active) setGenreOptions(mergeGenreOptions(response.data));
      })
      .catch(console.error);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const track = genreTrackRef.current;
    if (!track) return undefined;

    const updateScrollState = () => {
      setCanScrollGenres(track.scrollWidth > track.clientWidth + 1);
    };

    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, []);

  const normalizedCatalogQuery = normalizeGenre(catalogQuery);
  const filteredReleases = data.releases
    .filter((release) => {
      const releaseGenres = splitGenreNames(release.genre).map(normalizeGenre);
      return (
        (selectedGenre === 'Todos' || releaseGenres.includes(normalizeGenre(selectedGenre)))
        && (releaseTypeFilter === 'Todos' || release.release_type === releaseTypeFilter)
        && (!normalizedCatalogQuery || normalizeGenre(`${release.title} ${release.artist_name}`).includes(normalizedCatalogQuery))
      );
    })
    .sort((first, second) => {
      if (releaseSort === 'oldest') return String(first.release_date).localeCompare(String(second.release_date));
      if (releaseSort === 'title') return String(first.title).localeCompare(String(second.title));
      if (releaseSort === 'rating') {
        return Number(second.avg_rating || 0) - Number(first.avg_rating || 0)
          || Number(second.review_count || 0) - Number(first.review_count || 0);
      }
      return String(second.release_date).localeCompare(String(first.release_date));
    });

  const scrollGenres = (direction) => {
    const track = genreTrackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.max(track.clientWidth * 0.75, 220), behavior: 'smooth' });
  };

  const handleGenrePointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    genreDragRef.current = {
      startX: event.clientX,
      startScrollLeft: genreTrackRef.current.scrollLeft,
      isDragging: true,
      didDrag: false,
    };
  };

  const handleGenrePointerMove = (event) => {
    const drag = genreDragRef.current;
    if (!drag.isDragging) return;
    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 5) drag.didDrag = true;
    if (drag.didDrag) {
      event.preventDefault();
      genreTrackRef.current.scrollLeft = drag.startScrollLeft - distance;
    }
  };

  const stopGenreDrag = () => {
    genreDragRef.current.isDragging = false;
    if (genreDragRef.current.didDrag) {
      window.setTimeout(() => {
        genreDragRef.current.didDrag = false;
      }, 0);
    }
  };

  return (
    <div className="content-stack explore-page">
      <header className="explore-hero">
        <div className="explore-hero-copy">
          <p className="eyebrow">Descubra o que vem a seguir</p>
          <h1>Explore novos <span>universos</span></h1>
          <p>Encontre lançamentos, artistas e sons que combinam com o seu momento.</p>
        </div>
        <span className="explore-hero-mark" aria-hidden="true">♫</span>
      </header>

      <section className="explore-genre-section" aria-label="Explorar por gênero">
        <div className="explore-section-heading">
          <div>
            <p className="eyebrow">Escolha seu clima</p>
            <h2>Explore por gênero</h2>
          </div>
          {canScrollGenres && (
            <div className="genre-controls">
              <button type="button" aria-label="Ver gêneros anteriores" onClick={() => scrollGenres(-1)}>‹</button>
              <button type="button" aria-label="Ver mais gêneros" onClick={() => scrollGenres(1)}>›</button>
            </div>
          )}
        </div>
        <div className="genre-carousel">
          <div
            ref={genreTrackRef}
            className="genre-track"
            onPointerDown={handleGenrePointerDown}
            onPointerMove={handleGenrePointerMove}
            onPointerUp={stopGenreDrag}
            onPointerCancel={stopGenreDrag}
            onPointerLeave={() => {
              if (!genreDragRef.current.isDragging) return;
              stopGenreDrag();
              genreDragRef.current.didDrag = false;
            }}
            onClickCapture={(event) => {
              if (!genreDragRef.current.didDrag) return;
              event.preventDefault();
              event.stopPropagation();
              genreDragRef.current.didDrag = false;
            }}
            onScroll={() => {
              const track = genreTrackRef.current;
              setCanScrollGenres(track.scrollWidth > track.clientWidth + 1);
            }}
          >
            {['Todos', ...genreOptions].map((genre) => (
              <button
                type="button"
                className={`genre-pill${selectedGenre === genre ? ' is-selected' : ''}`}
                key={genre}
                aria-pressed={selectedGenre === genre}
                onClick={() => setSelectedGenre(genre)}
              >
                {genre}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="subsection explore-release-section">
        <div className="explore-section-heading">
          <div>
            <p className="eyebrow">Catálogo completo</p>
            <h2>Todos os lançamentos</h2>
          </div>
          <span className="explore-filter-label">{filteredReleases.length} encontrados</span>
        </div>
        <div className="listing-filters explore-catalog-filters">
          <input
            type="search"
            value={catalogQuery}
            onChange={(event) => setCatalogQuery(event.target.value)}
            placeholder="Buscar álbum, EP, single ou artista"
            aria-label="Buscar lançamentos"
          />
          <select aria-label="Filtrar por tipo de lançamento" value={releaseTypeFilter} onChange={(event) => setReleaseTypeFilter(event.target.value)}>
            <option>Todos</option>
            <option>Album</option>
            <option>EP</option>
            <option>Single</option>
          </select>
          <select aria-label="Ordenar lançamentos" value={releaseSort} onChange={(event) => setReleaseSort(event.target.value)}>
            <option value="newest">Mais recentes</option>
            <option value="oldest">Mais antigos</option>
            <option value="title">Título (A–Z)</option>
            <option value="rating">Melhor avaliados</option>
          </select>
        </div>
        <div className="card-grid">
          {filteredReleases.map((release) => (
            <LazyMount key={release.id} minHeight={150}>
              <ReleaseCard release={release} />
            </LazyMount>
          ))}
        </div>
        {filteredReleases.length === 0 && (
          <p className="explore-empty-state">Nenhum lançamento corresponde aos filtros selecionados.</p>
        )}
      </section>
    </div>
  );
}

function ArtistsPage() {
  const [artists, setArtists] = useState([]);
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState('popular');
  useEffect(() => {
    api.get('/artists').then((res) => setArtists(res.data)).catch(console.error);
  }, []);

  const filtered = artists
    .filter((artist) => `${artist.name || ''} ${artist.genre_names || artist.genre || ''}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sortMode === 'name'
      ? (a.name || '').localeCompare(b.name || '')
      : Number(b.release_count || 0) - Number(a.release_count || 0));

  return (
    <div className="content-stack artists-page">
      <header className="artists-page-header">
        <div>
          <p className="eyebrow">Explore o catálogo</p>
          <h1>Artistas</h1>
          <p>Encontre novos sons, explore discografias e siga seus artistas favoritos.</p>
        </div>
        <span className="artists-page-count">{artists.length} artistas</span>
      </header>
      <div className="artists-toolbar">
        <input className="search-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisar artistas ou gêneros" />
        <select aria-label="Ordenar artistas" value={sortMode} onChange={(e) => setSortMode(e.target.value)}>
          <option value="popular">Mais lançamentos</option>
          <option value="name">Nome A-Z</option>
        </select>
      </div>
      {filtered.length ? (
        <>
          <div className="artist-grid">
          {filtered.map((artist) => (
            <LazyMount key={artist.id} minHeight={110}>
              <ArtistCard artist={artist} />
            </LazyMount>
          ))}
          </div>
          
        </>
      ) : (
        <div className="profile-empty-state glass-panel">
          <span aria-hidden="true">⌕</span>
          <h3>Nenhum artista encontrado</h3>
          <p>Tente outro nome ou gênero.</p>
        </div>
      )}
    </div>
  );
}

function FollowButton({ userId, initialFollowing = false, onChange }) {
  const { user } = useAuth();
  const [following, setFollowing] = useState(Boolean(initialFollowing));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setFollowing(Boolean(initialFollowing));
  }, [userId, initialFollowing]);

  if (Number(user?.id) === Number(userId)) return null;
  if (!user) {
    return <Link to="/auth" className="follow-btn">Entrar para seguir</Link>;
  }
  if (!isAccountApproved(user)) {
    return <button type="button" className="follow-btn" disabled title="Sua conta precisa ser aprovada para seguir pessoas.">Aguardando aprovação</button>;
  }

  const toggleFollow = async () => {
    setIsSaving(true);
    setError('');
    try {
      const response = following
        ? await api.delete(`/users/${userId}/follow`)
        : await api.post(`/users/${userId}/follow`);
      setFollowing(Boolean(response.data.following));
      onChange?.(Boolean(response.data.following));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível atualizar o seguimento.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="follow-control">
      <button
        type="button"
        className={`follow-btn${following ? ' is-following' : ''}`}
        aria-pressed={following}
        disabled={isSaving}
        onClick={toggleFollow}
      >
        {isSaving ? 'Salvando...' : following ? 'Seguindo' : 'Seguir'}
      </button>
      {error && <span className="follow-error" role="alert">{error}</span>}
    </div>
  );
}

function ArtistFollowButton({ artistId }) {
  const { user } = useAuth();
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setFollowing(false);
      setFollowerCount(0);
      return undefined;
    }

    let active = true;
    api.get(`/artists/${artistId}/follow`)
      .then((response) => {
        if (!active) return;
        setFollowing(Boolean(response.data.following));
        setFollowerCount(Number(response.data.follower_count || 0));
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.response?.data?.error || 'Não foi possível carregar o seguimento do artista.');
      });

    return () => { active = false; };
  }, [artistId, user?.id]);

  if (!user) return <Link to="/auth" className="follow-btn">Entrar para seguir artista</Link>;
  if (!isAccountApproved(user)) {
    return <button type="button" className="follow-btn" disabled title="Sua conta precisa ser aprovada para seguir artistas.">Aguardando aprovação</button>;
  }

  const toggleFollow = async () => {
    setIsSaving(true);
    setError('');
    try {
      const response = following
        ? await api.delete(`/artists/${artistId}/follow`)
        : await api.post(`/artists/${artistId}/follow`);
      setFollowing(Boolean(response.data.following));
      setFollowerCount(Number(response.data.follower_count || 0));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível atualizar o seguimento do artista.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="artist-follow-control">
      <button
        type="button"
        className={`follow-btn${following ? ' is-following' : ''}`}
        aria-pressed={following}
        disabled={isSaving}
        onClick={toggleFollow}
      >
        {isSaving ? 'Salvando...' : following ? 'Seguindo artista' : 'Seguir artista'}
      </button>
      <span className="artist-follow-count">{followerCount} seguidores</span>
      {error && <span className="follow-error" role="alert">{error}</span>}
    </div>
  );
}

function ReviewLikeButton({ review, user, onChange }) {
  const [liked, setLiked] = useState(Boolean(review.liked_by_user));
  const [likeCount, setLikeCount] = useState(Number(review.like_count || 0));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLiked(Boolean(review.liked_by_user));
    setLikeCount(Number(review.like_count || 0));
  }, [review.id, review.liked_by_user, review.like_count]);

  if (!user) {
    return (
      <Link to="/auth" className="review-like-btn">
        ♡ Curtir · {likeCount}
      </Link>
    );
  }
  if (!isAccountApproved(user)) {
    return <button type="button" className="review-like-btn" disabled title="Sua conta precisa ser aprovada para curtir resenhas.">♡ Curtir · {likeCount}</button>;
  }

  const toggleLike = async () => {
    setIsSaving(true);
    setError('');
    try {
      const response = await api.post(`/reviews/${review.id}/like`);
      const nextLiked = Boolean(response.data.liked);
      const nextCount = Math.max(0, likeCount + (nextLiked ? 1 : -1));
      setLiked(nextLiked);
      setLikeCount(nextCount);
      onChange?.(nextLiked, nextCount);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível curtir esta resenha.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="review-like-control">
      <button
        type="button"
        className={`review-like-btn${liked ? ' is-liked' : ''}`}
        aria-pressed={liked}
        disabled={isSaving}
        onClick={toggleLike}
      >
        {liked ? '♥' : '♡'} · {likeCount}
      </button>
      {error && <span className="follow-error" role="alert">{error}</span>}
    </div>
  );
}

function ReviewCommentLikeButton({ comment, user }) {
  const [liked, setLiked] = useState(Boolean(Number(comment.liked_by_user)));
  const [likeCount, setLikeCount] = useState(Number(comment.like_count || 0));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLiked(Boolean(Number(comment.liked_by_user)));
    setLikeCount(Number(comment.like_count || 0));
  }, [comment.id, comment.liked_by_user, comment.like_count]);

  if (!user) {
    return (
      <Link
        to="/auth"
        className="review-comment-like-btn"
        aria-label={`Entre para curtir comentário. ${likeCount} curtidas.`}
      >
        <span aria-hidden="true">♡</span>
        <span>{likeCount}</span>
      </Link>
    );
  }
  if (!isAccountApproved(user)) {
    return (
      <button
        type="button"
        className="review-comment-like-btn"
        disabled
        title="Sua conta precisa ser aprovada para curtir comentários."
      >
        <span aria-hidden="true">♡</span>
        <span>{likeCount}</span>
      </button>
    );
  }

  const toggleLike = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError('');
    try {
      const response = await api.post(`/review-comments/${comment.id}/like`);
      setLiked(Boolean(response.data.liked));
      setLikeCount(Number(response.data.like_count || 0));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível curtir este comentário.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <span className="review-comment-like-control">
      <button
        type="button"
        className={`review-comment-like-btn${liked ? ' is-liked' : ''}`}
        aria-label={`${liked ? 'Descurtir' : 'Curtir'} comentário. ${likeCount} curtidas.`}
        aria-pressed={liked}
        disabled={isSaving}
        onClick={() => void toggleLike()}
      >
        <span aria-hidden="true">{liked ? '♥' : '♡'}</span>
        <span>{likeCount}</span>
      </button>
      {error && <small role="alert">{error}</small>}
    </span>
  );
}

function ReviewComments({ review, user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savingCommentId, setSavingCommentId] = useState(null);
  const [deletingCommentId, setDeletingCommentId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [commentActionError, setCommentActionError] = useState({ id: null, message: '' });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const commentsId = `review-comments-${review.id}`;

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setComments([]);
    setIsLoading(true);
    setLoadError('');
    api.get(`/reviews/${review.id}/comments`)
      .then((response) => {
        if (active) setComments(response.data.comments || []);
      })
      .catch((requestError) => {
        if (active) setLoadError(requestError.response?.data?.error || 'Não foi possível carregar os comentários.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [isOpen, loadAttempt, review.id]);

  const submitComment = async (event) => {
    event.preventDefault();
    const commentText = draft.trim();
    if (!commentText || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const response = await api.post(`/reviews/${review.id}/comments`, { comment_text: commentText });
      setComments((current) => [...current, response.data.comment].slice(-100));
      setDraft('');
    } catch (requestError) {
      setSubmitError(requestError.response?.data?.error || 'Não foi possível publicar o comentário.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const canManageComment = (comment) => Boolean(
    user
    && isAccountApproved(user)
    && (Number(user.id) === Number(comment.user_id) || user.role === 'ADMIN')
  );

  const startEditingComment = (comment) => {
    setEditingCommentId(Number(comment.id));
    setEditDraft(comment.comment_text);
    setCommentActionError({ id: null, message: '' });
  };

  const saveComment = async (event, comment) => {
    event.preventDefault();
    const commentText = editDraft.trim();
    if (!commentText || savingCommentId != null) {
      if (!commentText) setCommentActionError({ id: Number(comment.id), message: 'O comentário não pode ficar vazio.' });
      return;
    }

    setSavingCommentId(Number(comment.id));
    setCommentActionError({ id: null, message: '' });
    try {
      const response = await api.put(`/review-comments/${comment.id}`, { comment_text: commentText });
      setComments((current) => current.map((item) => (
        Number(item.id) === Number(comment.id)
          ? { ...item, comment_text: response.data.comment.comment_text }
          : item
      )));
      setEditingCommentId(null);
      setEditDraft('');
    } catch (requestError) {
      setCommentActionError({
        id: Number(comment.id),
        message: requestError.response?.data?.error || 'Não foi possível editar este comentário.',
      });
    } finally {
      setSavingCommentId(null);
    }
  };

  const deleteComment = async (comment) => {
    if (!window.confirm('Excluir este comentário? Esta ação não pode ser desfeita.')) return;

    setDeletingCommentId(Number(comment.id));
    setCommentActionError({ id: null, message: '' });
    try {
      await api.delete(`/review-comments/${comment.id}`);
      setComments((current) => current.filter((item) => Number(item.id) !== Number(comment.id)));
      if (editingCommentId === Number(comment.id)) {
        setEditingCommentId(null);
        setEditDraft('');
      }
    } catch (requestError) {
      setCommentActionError({
        id: Number(comment.id),
        message: requestError.response?.data?.error || 'Não foi possível excluir este comentário.',
      });
    } finally {
      setDeletingCommentId(null);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`review-comments-toggle${isOpen ? ' is-open' : ''}`}
        aria-expanded={isOpen}
        aria-controls={commentsId}
        onClick={() => setIsOpen((current) => !current)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2v-6a7.5 7.5 0 1 1 17-3.5Z" />
          <path d="M8 11h8M8 14.5h5" />
        </svg>
        <span>{isOpen ? 'Ocultar comentários' : 'Comentar'}</span>
      </button>
      {isOpen && (
        <div id={commentsId} className="review-comments-panel">
          <header className="review-comments-heading">
            <div>
              <strong>Comentários</strong>
              <small>Compartilhe o que você achou desta resenha.</small>
            </div>
            <span>{comments.length} {comments.length === 1 ? 'comentário' : 'comentários'}</span>
          </header>
          {isLoading ? (
            <p className="review-comments-status" role="status">Carregando comentários…</p>
          ) : loadError ? (
            <div className="review-comments-error">
              <p role="alert">{loadError}</p>
              <button type="button" className="review-comments-retry" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
                Tentar novamente
              </button>
            </div>
          ) : comments.length ? (
            <div className="review-comment-list">
              {comments.map((comment) => {
                const isEditingComment = editingCommentId === Number(comment.id);
                const isDeletingComment = deletingCommentId === Number(comment.id);
                return (
                  <article key={comment.id} className="review-comment">
                    <img
                      src={comment.avatar_url || imagePlaceholder}
                      onError={(event) => handleImageError(event, imagePlaceholder)}
                      alt=""
                    />
                    <div>
                      <header>
                        <strong>{comment.full_name || comment.username}</strong>
                        <time dateTime={getDateTimeAttribute(comment.created_at)}>{formatDateTime(comment.created_at)}</time>
                      </header>
                      {isEditingComment ? (
                        <form className="review-comment-edit-form" onSubmit={(event) => void saveComment(event, comment)}>
                          <textarea
                            value={editDraft}
                            onChange={(event) => setEditDraft(event.target.value)}
                            maxLength={500}
                            rows={3}
                            aria-label="Editar comentário"
                            disabled={savingCommentId === Number(comment.id)}
                            autoFocus
                          />
                          <div>
                            <button
                              type="button"
                              className="review-comment-edit-cancel"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditDraft('');
                                setCommentActionError({ id: null, message: '' });
                              }}
                              disabled={savingCommentId === Number(comment.id)}
                            >
                              Cancelar
                            </button>
                            <button type="submit" disabled={savingCommentId === Number(comment.id) || !editDraft.trim()}>
                              {savingCommentId === Number(comment.id) ? 'Salvando…' : 'Salvar'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <p>{comment.comment_text}</p>
                          {canManageComment(comment) && (
                            <div className="review-comment-owner-actions">
                              <button
                                type="button"
                                onClick={() => startEditingComment(comment)}
                                disabled={isDeletingComment}
                                aria-label="Editar comentário"
                              >
                                <EditActionIcon />
                                Editar
                              </button>
                              <button
                                type="button"
                                className="is-danger"
                                onClick={() => void deleteComment(comment)}
                                disabled={isDeletingComment}
                                aria-label="Excluir comentário"
                              >
                                <span aria-hidden="true">×</span>
                                {isDeletingComment ? 'Excluindo…' : 'Excluir'}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                      {commentActionError.id === Number(comment.id) && commentActionError.message && (
                        <p className="review-comment-action-error" role="alert">{commentActionError.message}</p>
                      )}
                    </div>
                    <ReviewCommentLikeButton comment={comment} user={user} />
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="review-comments-status">Ainda não há comentários. Seja a primeira pessoa a comentar.</p>
          )}

          {!user ? (
            <Link to="/auth" className="review-comments-login">Entre para comentar</Link>
          ) : !isAccountApproved(user) ? (
            <p className="review-comments-status">Sua conta aguarda aprovação para poder comentar.</p>
          ) : (
            <form className="review-comment-form" onSubmit={submitComment}>
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Escreva um comentário…"
                aria-label="Escreva um comentário na resenha"
                disabled={isLoading || isSubmitting}
              />
              {submitError && <p className="review-comments-status review-comment-submit-error" role="alert">{submitError}</p>}
              <div>
                <small>{draft.length}/500</small>
                <button type="submit" className="secondary-btn" disabled={isLoading || isSubmitting || !draft.trim()}>
                  {isSubmitting ? 'Publicando…' : 'Enviar comentário'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </>
  );
}

function ShareActionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 16V4m0 0 5 5m-5-5L7 9" />
      <path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
    </svg>
  );
}

function EditActionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4L18.5 9.5a2.8 2.8 0 0 0-4-4L4 16v4Z" />
      <path d="M13.5 6.5 17.5 10.5" />
    </svg>
  );
}

function ShareReviewButton({ review, user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [shareMode, setShareMode] = useState('external');
  const [themeId, setThemeId] = useState('vinyl');
  const [showQuote, setShowQuote] = useState(true);
  const [previewUrl, setPreviewUrl] = useState('');
  const [storyBlob, setStoryBlob] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [recipientQuery, setRecipientQuery] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [isLoadingRecipients, setIsLoadingRecipients] = useState(false);
  const [internalNote, setInternalNote] = useState('');
  const [sendingUserId, setSendingUserId] = useState(null);
  const [sentUserIds, setSentUserIds] = useState([]);

  const canShareInternally = Boolean(user && isAccountApproved(user));
  const cardAccent = review?.release_accent_color || review?.accent_color || review?.artist_accent_color || '#31b6c5';

  useEffect(() => {
    if (!isOpen || shareMode !== 'external') return undefined;
    let active = true;
    setIsGenerating(true);
    setErrorMessage('');

    renderStoryCard({
      review,
      themeId,
      showQuote,
      fallbackCover: getReleaseFallbackImage({ title: review?.release_title }),
    })
      .then((result) => {
        if (!active) return;
        setStoryBlob(result.blob);
        setPreviewUrl(result.dataUrl);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(error.message || 'Não foi possível gerar o cartão do Story.');
      })
      .finally(() => {
        if (active) setIsGenerating(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, shareMode, review, themeId, showQuote]);

  useEffect(() => {
    if (!isOpen || shareMode !== 'internal' || !canShareInternally) return undefined;
    const trimmed = recipientQuery.trim();
    if (trimmed.length === 1) {
      setRecipients([]);
      setIsLoadingRecipients(false);
      return undefined;
    }

    let active = true;
    setIsLoadingRecipients(true);
    setErrorMessage('');
    const timer = window.setTimeout(() => {
      api.get('/users', { params: trimmed ? { q: trimmed } : {} })
        .then((response) => {
          if (active) setRecipients(response.data || []);
        })
        .catch((error) => {
          if (active) {
            setRecipients([]);
            setErrorMessage(error.response?.data?.error || 'Não foi possível carregar seus seguidores.');
          }
        })
        .finally(() => {
          if (active) setIsLoadingRecipients(false);
        });
    }, trimmed ? 220 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isOpen, shareMode, canShareInternally, recipientQuery]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const openModal = () => {
    setStatusMessage('');
    setErrorMessage('');
    setIsOpen(true);
  };

  const slugName = String(review?.release_title || 'resenha')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'resenha';
  const fileName = `aeromusic-story-${slugName}.png`;

  const downloadPng = () => {
    if (!storyBlob) return;
    const url = URL.createObjectURL(storyBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage('Imagem 9:16 salva! Agora é só postar nos Stories do Instagram.');
  };

  const shareUrl = `${window.location.origin}/releases/${review.release_id}?review=${encodeURIComponent(review.id)}`;

  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatusMessage('Link copiado! Cole como sticker no seu Story.');
    } catch {
      setErrorMessage('Não foi possível copiar o link agora.');
    }
  };

  const shareToStories = async () => {
    if (!storyBlob) return;
    const file = new File([storyBlob], fileName, { type: 'image/png' });
    const shareData = {
      files: [file],
      title: review?.release_title || 'Resenha no AeroMusic',
      text: `Confira minha resenha de ${review?.release_title || 'um lançamento'} no AeroMusic`,
    };
    const shareDataWithLink = { ...shareData, url: shareUrl };

    if (!navigator.share || !(navigator.canShare?.(shareData) ?? true)) {
      downloadPng();
      setStatusMessage('Imagem salva! Adicione um sticker de Link no Story — use "Copiar link para sticker".');
      return;
    }

    try {
      const canShareWithLink = navigator.canShare?.(shareDataWithLink) ?? true;
      await navigator.share(canShareWithLink ? shareDataWithLink : shareData);
      setStatusMessage(canShareWithLink
        ? 'Imagem compartilhada com o link! Se o Instagram não criar o sticker de Link, adicione-o com "Copiar link para sticker".'
        : 'Imagem compartilhada! Use "Copiar link para sticker" para adicionar o link clicável no Story.');
    } catch (error) {
      if (error?.name === 'AbortError') return;
      try {
        await navigator.share(shareData);
        setStatusMessage('Imagem compartilhada! Use "Copiar link para sticker" para adicionar o link clicável no Story.');
      } catch (fallbackError) {
        if (fallbackError?.name === 'AbortError') return;
        downloadPng();
        setStatusMessage('Não foi possível abrir o compartilhamento. Baixe a imagem e poste manualmente.');
      }
    }
  };

  const sendToFollower = async (person) => {
    if (!canShareInternally || sendingUserId) return;
    setSendingUserId(person.id);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await api.post(`/messages/${person.id}`, {
        body: internalNote.trim(),
        review_id: review.id,
      });
      setSentUserIds((current) => (current.includes(person.id) ? current : [...current, person.id]));
      setStatusMessage(`Resenha enviada para @${person.username}!`);
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Não foi possível enviar a resenha agora.');
    } finally {
      setSendingUserId(null);
    }
  };

  const getRelationTag = (person) => {
    if (person.is_following && person.is_follower) return 'Amigos';
    if (person.is_follower) return 'Segue você';
    if (person.is_following) return 'Seguindo';
    return 'Comunidade';
  };

  return (
    <>
      <button
        type="button"
        className="review-share-link"
        onClick={openModal}
        aria-label={`Compartilhar resenha de ${review?.release_title || 'lançamento'}`}
      >
        <ShareActionIcon />
        Compartilhar
      </button>

      {isOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="story-share-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            className="story-share-modal"
            style={{ '--story-accent': cardAccent }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="story-share-title"
          >
            <header className="story-share-header">
              <div>
                <p className="eyebrow">Compartilhar resenha</p>
                <h2 id="story-share-title">{review?.release_title || 'Lançamento'} · {review?.artist_name || 'AeroMusic'}</h2>
              </div>
              <button type="button" className="story-share-close" onClick={() => setIsOpen(false)} aria-label="Fechar janela de compartilhamento">
                <span aria-hidden="true">×</span>
              </button>
            </header>

            <div className="share-destination-tabs" role="tablist" aria-label="Como compartilhar">
              <button
                type="button"
                role="tab"
                aria-selected={shareMode === 'external'}
                className={`share-destination-tab${shareMode === 'external' ? ' is-active' : ''}`}
                onClick={() => {
                  setShareMode('external');
                  setStatusMessage('');
                  setErrorMessage('');
                }}
              >
                <strong>✦ Externo (Instagram Stories)</strong>
                <small>Cartão 9:16 aesthetic para postar ou baixar</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={shareMode === 'internal'}
                className={`share-destination-tab${shareMode === 'internal' ? ' is-active' : ''}`}
                onClick={() => {
                  setShareMode('internal');
                  setStatusMessage('');
                  setErrorMessage('');
                }}
              >
                <strong>↗ Seguidores (No site)</strong>
                <small>Envie pelo chat interno do AeroMusic</small>
              </button>
            </div>

            {shareMode === 'external' ? (
              <div className="story-share-layout">
                <div className="story-share-preview-frame">
                  {previewUrl ? (
                    <a
                      className="story-share-preview-link"
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Abrir resenha no site"
                      aria-label={`Abrir resenha de ${review?.release_title || 'lançamento'} no site`}
                    >
                      <img src={previewUrl} alt={`Prévia do cartão de Story para ${review?.release_title || 'resenha'}`} />
                    </a>
                  ) : (
                    <div className="story-share-placeholder">Gerando cartão…</div>
                  )}
                  {isGenerating && <span className="story-share-generating">Atualizando…</span>}
                </div>

                <div className="story-share-controls">
                  <div className="story-control-group">
                    <span className="story-control-label">Visual do cartão</span>
                    <div className="story-theme-pills" role="group" aria-label="Estilo do cartão">
                      {STORY_THEMES.map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          className={`story-theme-pill${themeId === theme.id ? ' is-active' : ''}`}
                          aria-pressed={themeId === theme.id}
                          onClick={() => setThemeId(theme.id)}
                        >
                          <strong>{theme.label}</strong>
                          <small>{theme.description}</small>
                        </button>
                      ))}
                    </div>
                  </div>

                  {Boolean(review?.review_text) && (
                    <label className="story-quote-toggle">
                      <input
                        type="checkbox"
                        checked={showQuote}
                        onChange={(event) => setShowQuote(event.target.checked)}
                      />
                      <span>Incluir trecho da sua resenha no cartão</span>
                    </label>
                  )}

                  {errorMessage && <p className="error-text" role="alert">{errorMessage}</p>}
                  {statusMessage && <p className="admin-notice" role="status">{statusMessage}</p>}

                  <div className="story-share-actions">
                    <button
                      type="button"
                      className="primary-btn"
                      disabled={isGenerating || !storyBlob}
                      onClick={shareToStories}
                    >
                      <ShareActionIcon />
                      Compartilhar nos Stories
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={isGenerating || !storyBlob}
                      onClick={downloadPng}
                    >
                      Baixar imagem (PNG)
                    </button>
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={copyInviteLink}
                    >
                      Copiar link para sticker
                    </button>
                  </div>
                  <p className="story-share-hint">
                    No celular, toque em &ldquo;Compartilhar nos Stories&rdquo; para abrir o menu nativo e escolher o Instagram.
                    O link da resenha é enviado junto com a imagem; se o Instagram não criar o sticker de Link automaticamente,
                    use &ldquo;Copiar link para sticker&rdquo; e adicione um sticker de Link no seu Story.
                  </p>
                </div>
              </div>
            ) : (
              <div className="share-internal-panel">
                <div className="share-internal-review-summary">
                  <img
                    src={review?.release_cover || getReleaseFallbackImage({ title: review?.release_title })}
                    onError={(event) => handleImageError(event, imagePlaceholder)}
                    alt=""
                  />
                  <div>
                    <small>RESENHA SELECIONADA · NOTA {review?.rating ?? 0}/10</small>
                    <strong>{review?.release_title || 'Lançamento'}</strong>
                    <span>{review?.artist_name || 'Artista'}</span>
                  </div>
                </div>

                {!canShareInternally ? (
                  <div className="share-internal-auth-gate">
                    <p>
                      {user
                        ? 'Sua conta precisa estar aprovada para enviar resenhas no chat interno.'
                        : 'Entre na sua conta para enviar esta resenha para seus seguidores pelo chat.'}
                    </p>
                    {!user && (
                      <Link to="/auth" className="primary-btn" onClick={() => setIsOpen(false)}>
                        Entrar no AeroMusic
                      </Link>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="share-internal-fields">
                      <input
                        type="text"
                        value={internalNote}
                        maxLength={400}
                        onChange={(event) => setInternalNote(event.target.value)}
                        placeholder="Mensagem opcional (ex.: Olha essa resenha!)"
                        aria-label="Mensagem opcional para enviar com a resenha"
                      />
                      <input
                        type="search"
                        value={recipientQuery}
                        onChange={(event) => setRecipientQuery(event.target.value)}
                        placeholder="Buscar seguidor por nome ou @usuário"
                        aria-label="Buscar pessoa para enviar resenha"
                      />
                    </div>

                    {errorMessage && <p className="error-text" role="alert">{errorMessage}</p>}
                    {statusMessage && <p className="admin-notice" role="status">{statusMessage}</p>}

                    <div className="share-internal-recipients">
                      {isLoadingRecipients ? (
                        <p className="share-internal-empty">Buscando seguidores e amigos…</p>
                      ) : recipientQuery.trim().length === 1 ? (
                        <p className="share-internal-empty">Digite pelo menos 2 caracteres para buscar.</p>
                      ) : recipients.length ? (
                        recipients.slice(0, 12).map((person) => {
                          const alreadySent = sentUserIds.includes(person.id);
                          const isSendingThis = sendingUserId === person.id;
                          return (
                            <div key={person.id} className="share-recipient-row">
                              <div className="share-recipient-user">
                                <img
                                  src={person.avatar_url || imagePlaceholder}
                                  onError={(event) => handleImageError(event, imagePlaceholder)}
                                  alt=""
                                />
                                <div>
                                  <strong>{person.full_name || person.username}</strong>
                                  <small>@{person.username} · {getRelationTag(person)}</small>
                                </div>
                              </div>
                              <button
                                type="button"
                                className={alreadySent ? 'secondary-btn compact-btn' : 'primary-btn compact-btn'}
                                disabled={Boolean(sendingUserId) || alreadySent}
                                onClick={() => sendToFollower(person)}
                              >
                                {alreadySent ? 'Enviado ✓' : isSendingThis ? 'Enviando…' : 'Enviar'}
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <p className="share-internal-empty">Nenhuma pessoa encontrada.</p>
                      )}
                    </div>

                    <div className="share-internal-footer">
                      <Link
                        to={`/chat?review=${encodeURIComponent(review.id)}`}
                        className="secondary-btn"
                        onClick={() => setIsOpen(false)}
                      >
                        Abrir chat completo ↗
                      </Link>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}

function ReviewOwnerActions({ review, user, onUpdated, onDeleted }) {
  const [isEditing, setIsEditing] = useState(false);
  const [rating, setRating] = useState(Number(review.rating));
  const [reviewText, setReviewText] = useState(review.review_text || '');
  const [gifUrl, setGifUrl] = useState(review.gif_url || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUploadingGif, setIsUploadingGif] = useState(false);
  const [error, setError] = useState('');
  const isOwner = user && Number(user.id) === Number(review.user_id);

  if (!isOwner || !isAccountApproved(user)) return null;

  const openEditor = () => {
    setRating(Number(review.rating));
    setReviewText(review.review_text || '');
    setGifUrl(review.gif_url || '');
    setError('');
    setIsEditing(true);
  };

  const submitEdit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      await api.put(`/reviews/${review.id}`, {
        rating: Number(rating),
        review_text: reviewText,
        gif_url: gifUrl,
      });
      onUpdated({
        ...review,
        rating: Number(rating),
        review_text: reviewText,
        gif_url: gifUrl,
      });
      setIsEditing(false);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível salvar as alterações da resenha.');
    } finally {
      setIsSaving(false);
    }
  };

  const uploadGif = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.type !== 'image/gif') {
      setError('Selecione um arquivo GIF válido.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('O GIF deve ter no máximo 10 MB.');
      return;
    }

    setError('');
    setIsUploadingGif(true);
    try {
      setGifUrl(await uploadImage(file));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível enviar o GIF.');
    } finally {
      setIsUploadingGif(false);
    }
  };

  const deleteReview = async () => {
    if (!window.confirm(`Excluir sua resenha de "${review.release_title || 'este lançamento'}"? Esta ação não pode ser desfeita.`)) return;
    setIsDeleting(true);
    setError('');
    try {
      await api.delete(`/reviews/${review.id}`);
      onDeleted(review.id);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Não foi possível excluir esta resenha.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="review-owner-actions">
        <button type="button" className="secondary-btn compact-btn" onClick={openEditor}>
          Editar resenha
        </button>
        <button type="button" className="danger-btn compact-btn" disabled={isDeleting} onClick={deleteReview}>
          {isDeleting ? 'Excluindo…' : 'Excluir resenha'}
        </button>
        {error && !isEditing && <p className="review-error" role="alert">{error}</p>}
      </div>

      {isEditing && (
        <div
          className="modal-backdrop review-backdrop"
          onClick={() => !isSaving && !isUploadingGif && setIsEditing(false)}
        >
          <section
            className="review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`edit-review-title-${review.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="review-modal-header">
              <div>
                <p className="eyebrow">Sua opinião importa</p>
                <h2 id={`edit-review-title-${review.id}`}>Editar resenha</h2>
              </div>
              <button
                type="button"
                className="close-btn review-close-btn"
                aria-label="Fechar edição"
                disabled={isSaving || isUploadingGif}
                onClick={() => setIsEditing(false)}
              >
                ×
              </button>
            </header>

            <form className="review-form" onSubmit={submitEdit}>
              <section className="review-rating-section">
                <div className="review-rating-heading">
                  <div>
                    <h3>Que nota você daria?</h3>
                    <p>Escolha uma nota de 0 a 10.</p>
                  </div>
                  <div className="review-score" aria-live="polite">
                    <strong>{rating}</strong>
                    <span>/10</span>
                  </div>
                </div>
                <input
                  className="review-rating-slider"
                  type="range"
                  min="0"
                  max="10"
                  step="1"
                  value={rating}
                  aria-label={`Nota: ${rating} de 10`}
                  onChange={(event) => setRating(Number(event.target.value))}
                />
                <div className="review-rating-scale" aria-hidden="true">
                  <span>Não gostei</span>
                  <span>Adorei</span>
                </div>
              </section>

              <label className="review-text-label" htmlFor={`edit-review-text-${review.id}`}>
                <span>Conte o que achou <small>opcional</small></span>
                <textarea
                  id={`edit-review-text-${review.id}`}
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                  placeholder="O que mais chamou sua atenção neste lançamento?"
                  rows="5"
                  maxLength={300}
                  disabled={isSaving || isUploadingGif}
                />
                <small className="review-character-count" aria-live="polite">{reviewText.length}/300 caracteres</small>
              </label>

              <div className="review-gif-picker">
                <label htmlFor={`edit-review-gif-${review.id}`}>
                  <span aria-hidden="true">▧</span>
                  {isUploadingGif ? 'Enviando GIF…' : gifUrl ? 'Trocar GIF' : 'Adicionar GIF'}
                </label>
                <input
                  id={`edit-review-gif-${review.id}`}
                  type="file"
                  accept="image/gif,.gif"
                  onChange={uploadGif}
                  disabled={isSaving || isUploadingGif}
                />
                {gifUrl && (
                  <div className="review-gif-preview">
                    <ReviewGif src={gifUrl} />
                    <button type="button" className="ghost-btn compact-btn" onClick={() => setGifUrl('')}>
                      Remover GIF
                    </button>
                  </div>
                )}
              </div>

              {error && <p className="review-error" role="alert">{error}</p>}

              <div className="review-modal-actions">
                <button
                  className="secondary-btn"
                  type="button"
                  disabled={isSaving || isUploadingGif}
                  onClick={() => setIsEditing(false)}
                >
                  Cancelar
                </button>
                <button className="primary-btn" type="submit" disabled={isSaving || isUploadingGif}>
                  {isSaving ? 'Salvando…' : 'Salvar alterações'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function ReviewExtraActions({ children }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`review-extra-actions${isOpen ? ' is-open' : ''}`}>
      <button
        type="button"
        className="review-options-toggle"
        aria-label="Opções da resenha"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((value) => !value)}
      >
        <span aria-hidden="true">⋮</span>
      </button>
      <div className="review-extra-actions-menu">
        {children}
      </div>
    </div>
  );
}

function ReviewGif({ src }) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) return null;

  return (
    <figure className="review-gif-frame">
      <img src={src} alt="GIF compartilhado na resenha" loading="lazy" onError={() => setHasError(true)} />
    </figure>
  );
}

function SocialPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [followFilter, setFollowFilter] = useState('all');
  const [userSort, setUserSort] = useState('name');
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const search = query.trim();
    if (search.length === 1) {
      setUsers([]);
      setError('Digite pelo menos 2 caracteres para buscar pessoas.');
      setIsLoading(false);
      return undefined;
    }

    setError('');
    setIsLoading(true);
    const timer = setTimeout(() => {
      api.get('/users', { params: search ? { q: search } : {} })
        .then((response) => {
          if (active) setUsers(response.data || []);
        })
        .catch((requestError) => {
          if (active) {
            setUsers([]);
            setError(requestError.response?.data?.error || 'Não foi possível carregar as pessoas.');
          }
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const filteredUsers = users
    .filter((person) => (
      followFilter === 'all'
      || (followFilter === 'following' ? Boolean(person.followed_by_user) : !person.followed_by_user)
    ))
    .sort((first, second) => userSort === 'followers'
      ? Number(second.follower_count || 0) - Number(first.follower_count || 0)
        || String(first.full_name || first.username).localeCompare(String(second.full_name || second.username))
      : String(first.full_name || first.username).localeCompare(String(second.full_name || second.username)));

  return (
    <div className="content-stack social-page">
      <header className="social-hero glass-panel">
        <p className="eyebrow">Música fica melhor junto</p>
        <h1>Social</h1>
        <p>Encontre pessoas, acompanhe suas descobertas e compartilhe o que você ouve.</p>
        <label className="social-search">
          <span className="sr-only">Buscar pessoas por nome ou usuário</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nome ou @usuário"
            maxLength={100}
          />
        </label>
      </header>

      <section className="social-results">
        <div className="profile-section-heading">
          <div>
            <p className="eyebrow">{query.trim() ? 'Resultados da busca' : 'Novas conexões'}</p>
            <h2>{query.trim() ? 'Pessoas' : 'Descubra pessoas'}</h2>
          </div>
          {!isLoading && <span className="social-result-count">{filteredUsers.length} perfis</span>}
        </div>
        <div className="listing-filters">
          <select aria-label="Filtrar pessoas por relacionamento" value={followFilter} onChange={(event) => setFollowFilter(event.target.value)}>
            <option value="all">Todos os perfis</option>
            <option value="following">Pessoas que sigo</option>
            <option value="not-following">Pessoas que ainda não sigo</option>
          </select>
          <select aria-label="Ordenar pessoas" value={userSort} onChange={(event) => setUserSort(event.target.value)}>
            <option value="name">Nome (A–Z)</option>
            <option value="followers">Mais seguidores</option>
          </select>
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        {isLoading ? (
          <div className="loading-panel">Carregando pessoas…</div>
        ) : filteredUsers.length ? (
          <div className="social-user-grid">
            {filteredUsers.map((person) => (
              <article key={person.id} className="social-user-card glass-panel">
                <Link to={`/profile/${person.id}`} className="social-user-link">
                  <img src={person.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                  <span className="social-user-copy">
                    <strong>{person.full_name || person.username}</strong>
                    <small>@{person.username}</small>
                  </span>
                </Link>
                <p>{person.bio || 'Ainda não adicionou uma biografia.'}</p>
                <div className="social-user-footer">
                  <span>{Number(person.follower_count || 0)} seguidores</span>
                  <div className="social-user-actions">
                    {user && isAccountApproved(user) && (
                      <Link className="chat-contact-link" to={`/chat?with=${person.id}`}>Mensagem</Link>
                    )}
                    <FollowButton
                      userId={person.id}
                      initialFollowing={Boolean(person.followed_by_user)}
                      onChange={(isFollowing) => setUsers((current) => current.map((item) => (
                        String(item.id) === String(person.id)
                          ? {
                            ...item,
                            follower_count: Math.max(0, Number(item.follower_count || 0) + (isFollowing ? 1 : -1)),
                            followed_by_user: isFollowing,
                          }
                          : item
                      )))}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : !error ? (
          <div className="profile-empty-state glass-panel">
            <span aria-hidden="true">⌕</span>
            <h3>Ninguém encontrado por enquanto</h3>
            <p>Tente buscar por outro nome ou usuário.</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function ChatPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [groups, setGroups] = useState([]);
  const [contactSearch, setContactSearch] = useState('');
  const [contactResults, setContactResults] = useState([]);
  const [isSearchingContacts, setIsSearchingContacts] = useState(false);
  const [isContactSearchFocused, setIsContactSearchFocused] = useState(false);
  const [followedUsers, setFollowedUsers] = useState([]);
  const [isLoadingFollowedUsers, setIsLoadingFollowedUsers] = useState(false);
  const [followedUsersError, setFollowedUsersError] = useState('');
  const [activeContact, setActiveContact] = useState(null);
  const [activeGroupDetails, setActiveGroupDetails] = useState(null);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [groupMemberResults, setGroupMemberResults] = useState([]);
  const [selectedGroupMembers, setSelectedGroupMembers] = useState([]);
  const [groupCreateError, setGroupCreateError] = useState('');
  const [isSearchingGroupMembers, setIsSearchingGroupMembers] = useState(false);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [attachmentError, setAttachmentError] = useState('');
  const [sharedReview, setSharedReview] = useState(null);
  const [sharedMusic, setSharedMusic] = useState(null);
  const [shareReviewError, setShareReviewError] = useState('');
  const [inboxError, setInboxError] = useState('');
  const [threadError, setThreadError] = useState('');
  const [isLoadingInbox, setIsLoadingInbox] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isLoadingReview, setIsLoadingReview] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const messageListRef = useRef(null);
  const draftInputRef = useRef(null);
  const contactSearchInputRef = useRef(null);
  const shouldStickToBottom = useRef(true);
  const messagesRef = useRef([]);
  const [newMessageCount, setNewMessageCount] = useState(0);
  const activeGroupId = searchParams.get('group') || '';
  const activeUserId = activeGroupId ? '' : searchParams.get('with') || '';
  const shareReviewId = searchParams.get('review') || '';
  const shareReleaseId = searchParams.get('release') || '';
  const shareTrackId = searchParams.get('track') || '';
  const canSendMessages = isAccountApproved(user);

  const updateLoadedMessages = useCallback((nextMessages) => {
    const previousMessageIds = new Set(messagesRef.current.map((message) => String(message.id)));
    const incomingCount = nextMessages.filter((message) => (
      !previousMessageIds.has(String(message.id))
      && Number(message.sender_id) !== Number(user.id)
    )).length;
    if (!shouldStickToBottom.current && incomingCount) {
      setNewMessageCount((count) => count + incomingCount);
    }
    messagesRef.current = nextMessages;
    setMessages(nextMessages);
  }, [user.id]);

  const refreshConversations = useCallback(async () => {
    const response = await api.get('/messages/conversations');
    setConversations(response.data.conversations || []);
    setGroups(response.data.groups || []);
    setInboxError('');
  }, []);

  useEffect(() => {
    let active = true;
    const loadConversations = async () => {
      try {
        const response = await api.get('/messages/conversations');
        if (active) {
          setConversations(response.data.conversations || []);
          setGroups(response.data.groups || []);
          setInboxError('');
        }
      } catch (error) {
        if (active) setInboxError(error.response?.data?.error || 'Não foi possível carregar suas conversas.');
      } finally {
        if (active) setIsLoadingInbox(false);
      }
    };

    void loadConversations();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadConversations();
    }, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    setIsLoadingFollowedUsers(true);
    setFollowedUsersError('');
    api.get(`/users/${user.id}/following`)
      .then((response) => {
        if (active) setFollowedUsers(response.data || []);
      })
      .catch((error) => {
        if (active) {
          setFollowedUsers([]);
          setFollowedUsersError(error.response?.data?.error || 'Não foi possível carregar as sugestões de pessoas.');
        }
      })
      .finally(() => {
        if (active) setIsLoadingFollowedUsers(false);
      });
    return () => { active = false; };
  }, [user.id]);

  useEffect(() => {
    const query = contactSearch.trim();
    if (query.length < 2) {
      setContactResults([]);
      setIsSearchingContacts(false);
      return undefined;
    }

    let active = true;
    setContactResults([]);
    setInboxError('');
    setIsSearchingContacts(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await api.get('/users', { params: { q: query } });
        if (active) setContactResults(response.data || []);
      } catch (error) {
        if (active) {
          setContactResults([]);
          setInboxError(error.response?.data?.error || 'Não foi possível buscar pessoas.');
        }
      } finally {
        if (active) setIsSearchingContacts(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [contactSearch]);

  useEffect(() => {
    const query = groupMemberSearch.trim();
    if (!isCreateGroupOpen) {
      setGroupMemberResults([]);
      setIsSearchingGroupMembers(false);
      return undefined;
    }
    if (query.length < 2) {
      setGroupMemberResults(followedUsers);
      setIsSearchingGroupMembers(false);
      return undefined;
    }

    let active = true;
    setGroupMemberResults([]);
    setIsSearchingGroupMembers(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await api.get('/users', { params: { q: query } });
        if (active) {
          setGroupMemberResults(response.data || []);
          setGroupCreateError('');
        }
      } catch (error) {
        if (active) {
          setGroupMemberResults([]);
          setGroupCreateError(error.response?.data?.error || 'Não foi possível buscar pessoas.');
        }
      } finally {
        if (active) setIsSearchingGroupMembers(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [groupMemberSearch, isCreateGroupOpen, followedUsers]);

  useEffect(() => {
    if (!isCreateGroupOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsCreateGroupOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isCreateGroupOpen]);

  useEffect(() => {
    if (!activeUserId) {
      setActiveContact(null);
      return undefined;
    }

    let active = true;
    const knownContact = [...conversations, ...contactResults]
      .find((contact) => String(contact.id) === String(activeUserId));
    if (knownContact) {
      setActiveContact(knownContact);
    } else {
      setActiveContact(null);
      api.get(`/users/${activeUserId}`)
        .then((response) => {
          if (active) setActiveContact(response.data);
        })
        .catch((error) => {
          if (active) setThreadError(error.response?.data?.error || 'Não foi possível abrir esta conversa.');
        });
    }
    return () => { active = false; };
  }, [activeUserId, conversations, contactResults]);

  useEffect(() => {
    if (!activeUserId && !activeGroupId) {
      messagesRef.current = [];
      setMessages([]);
      setNewMessageCount(0);
      setActiveGroupDetails(null);
      setIsLoadingMessages(false);
      return undefined;
    }

    let active = true;
    setThreadError('');
    const loadMessages = async () => {
      try {
        const response = await api.get(activeGroupId
          ? `/messages/groups/${activeGroupId}/messages`
          : `/messages/${activeUserId}`);
        if (!active) return;
        updateLoadedMessages(response.data.messages || []);
        if (activeGroupId) {
          setActiveGroupDetails({ ...response.data.group, members: response.data.members || [] });
        }
        setThreadError('');
      } catch (error) {
        if (active) setThreadError(error.response?.data?.error || 'Não foi possível carregar as mensagens.');
      } finally {
        if (active) setIsLoadingMessages(false);
      }
    };

    messagesRef.current = [];
    setMessages([]);
    setNewMessageCount(0);
    shouldStickToBottom.current = true;
    setActiveGroupDetails(null);
    setIsLoadingMessages(true);
    void loadMessages();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadMessages();
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeUserId, activeGroupId, updateLoadedMessages]);

  useEffect(() => {
    if (!shareReviewId) {
      setSharedReview(null);
      setShareReviewError('');
      setIsLoadingReview(false);
      return undefined;
    }

    let active = true;
    setSharedReview(null);
    setShareReviewError('');
    setIsLoadingReview(true);
    api.get(`/reviews/${shareReviewId}/share-preview`)
      .then((response) => {
        if (active) setSharedReview(response.data);
      })
      .catch((error) => {
        if (active) setShareReviewError(error.response?.data?.error || 'Não foi possível carregar esta resenha.');
      })
      .finally(() => {
        if (active) setIsLoadingReview(false);
      });

    return () => { active = false; };
  }, [shareReviewId]);

  useEffect(() => {
    if (!shareReleaseId && !shareTrackId) {
      setSharedMusic(null);
      return undefined;
    }
    let active = true;
    api.get(`/releases/${shareReleaseId || shareTrackId}`)
      .then(({ data }) => {
        const release = data.release;
        const track = shareTrackId ? (data.tracks || []).find((item) => String(item.id) === String(shareTrackId)) : null;
        if (active && release) setSharedMusic({ release, track });
      })
      .catch(() => { if (active) setSharedMusic(null); });
    return () => { active = false; };
  }, [shareReleaseId, shareTrackId]);

  useEffect(() => () => {
    if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
  }, [attachment]);

  useLayoutEffect(() => {
    const messageList = messageListRef.current;
    if (messageList && shouldStickToBottom.current) {
      messageList.scrollTop = messageList.scrollHeight;
    }
  }, [messages]);

  const selectContact = (contact) => {
    shouldStickToBottom.current = true;
    setNewMessageCount(0);
    setActiveContact(contact);
    setIsContactSearchFocused(false);
    setContactSearch('');
    setContactResults([]);
    setThreadError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('group');
    nextParams.set('with', String(contact.id));
    setSearchParams(nextParams);
  };

  const selectGroup = (group) => {
    shouldStickToBottom.current = true;
    setNewMessageCount(0);
    setIsContactSearchFocused(false);
    setContactSearch('');
    setContactResults([]);
    setThreadError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('with');
    nextParams.set('group', String(group.id));
    setSearchParams(nextParams);
  };

  const closeConversation = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('with');
    nextParams.delete('group');
    setSearchParams(nextParams);
  };

  const toggleGroupMember = (member) => {
    const alreadySelected = selectedGroupMembers.some((selected) => String(selected.id) === String(member.id));
    if (alreadySelected) {
      setSelectedGroupMembers((current) => current.filter((selected) => String(selected.id) !== String(member.id)));
      setGroupCreateError('');
      return;
    }
    if (selectedGroupMembers.length >= 30) {
      setGroupCreateError('Um grupo pode ter até 30 pessoas além de você.');
      return;
    }
    setSelectedGroupMembers((current) => [...current, member]);
    setGroupCreateError('');
  };

  const createGroup = async (event) => {
    event.preventDefault();
    const name = groupNameDraft.trim();
    if (!name) {
      setGroupCreateError('Digite um nome para o grupo.');
      return;
    }
    if (!selectedGroupMembers.length) {
      setGroupCreateError('Selecione pelo menos uma pessoa para criar o grupo.');
      return;
    }
    if (!canSendMessages || isCreatingGroup) return;

    setIsCreatingGroup(true);
    setGroupCreateError('');
    let createdGroup;
    try {
      const response = await api.post('/messages/groups', {
        name,
        member_ids: selectedGroupMembers.map((member) => member.id),
      });
      createdGroup = response.data.group;
    } catch (error) {
      setGroupCreateError(error.response?.data?.error || 'Não foi possível criar o grupo.');
      setIsCreatingGroup(false);
      return;
    }

    setIsCreatingGroup(false);
    setGroups((current) => [createdGroup, ...current.filter((group) => String(group.id) !== String(createdGroup.id))]);
    setIsCreateGroupOpen(false);
    setGroupNameDraft('');
    setGroupMemberSearch('');
    setSelectedGroupMembers([]);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('with');
    nextParams.set('group', String(createdGroup.id));
    setSearchParams(nextParams);
    try {
      await refreshConversations();
    } catch (error) {
      setInboxError(error.response?.data?.error || 'O grupo foi criado, mas não foi possível atualizar a lista.');
    }
  };

  const removeSharedReview = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('review');
    setSearchParams(nextParams);
  };

  const removeSharedMusic = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('release');
    nextParams.delete('track');
    setSearchParams(nextParams);
  };

  const handleAttachmentChange = (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const acceptedTypes = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
    if (!acceptedTypes.has(file.type)) {
      setAttachmentError('Escolha uma imagem JPG, PNG, GIF ou WebP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setAttachmentError('A imagem deve ter no máximo 10 MB.');
      return;
    }

    setAttachmentError('');
    setAttachment({ file, previewUrl: URL.createObjectURL(file) });
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if ((!activeUserId && !activeGroupId) || (!body && !attachment && !sharedReview && !sharedMusic) || !canSendMessages || isSending) return;

    setIsSending(true);
    setThreadError('');
    try {
      const imageUrl = attachment ? await uploadImage(attachment.file) : null;
      await api.post(activeGroupId
        ? `/messages/groups/${activeGroupId}/messages`
        : `/messages/${activeUserId}`, {
        body,
        image_url: imageUrl,
        review_id: sharedReview?.id || null,
        shared_release_id: sharedMusic?.release?.id || null,
        shared_track_id: sharedMusic?.track?.id || null,
      });
    } catch (error) {
      setThreadError(error.response?.data?.error || 'Não foi possível enviar a mensagem.');
      setIsSending(false);
      return;
    }

    setDraft('');
    setAttachment(null);
    if (sharedReview) removeSharedReview();
    if (sharedMusic) removeSharedMusic();
    setIsSending(false);

    try {
      const messageResponse = await api.get(activeGroupId
        ? `/messages/groups/${activeGroupId}/messages`
        : `/messages/${activeUserId}`);
      if (activeGroupId && String(searchParams.get('group')) === String(activeGroupId)) {
        setActiveGroupDetails({ ...messageResponse.data.group, members: messageResponse.data.members || [] });
        updateLoadedMessages(messageResponse.data.messages || []);
      } else if (activeUserId && String(searchParams.get('with')) === String(activeUserId)) {
        updateLoadedMessages(messageResponse.data.messages || []);
      }
      setThreadError('');
    } catch (error) {
      setThreadError(error.response?.data?.error || 'A mensagem foi enviada, mas não foi possível atualizar a conversa.');
      return;
    }

    try {
      await refreshConversations();
    } catch (error) {
      setInboxError(error.response?.data?.error || 'A mensagem foi enviada, mas não foi possível atualizar a lista de conversas.');
    }
  };

  const selectedContact = activeGroupId ? null : (
    (String(activeContact?.id) === String(activeUserId) ? activeContact : null)
    || conversations.find((contact) => String(contact.id) === String(activeUserId))
    || contactResults.find((contact) => String(contact.id) === String(activeUserId))
  );
  const selectedGroup = activeGroupId
    ? (String(activeGroupDetails?.id) === String(activeGroupId)
      ? activeGroupDetails
      : groups.find((group) => String(group.id) === String(activeGroupId)))
    : null;
  const hasActiveThread = Boolean(selectedContact || selectedGroup);
  const followedContactSuggestions = followedUsers
    .filter((person) => !conversations.some((contact) => String(contact.id) === String(person.id)))
    .slice(0, 5);

  return (
    <div className="content-stack chat-page">
      <header className="chat-page-heading">
        <div>
          <p className="eyebrow">Conecte-se pela música</p>
          <h1>Mensagens</h1>
        </div>
        <Link to="/social" className="secondary-btn">Encontrar pessoas</Link>
      </header>

      <section className={`chat-shell glass-panel${hasActiveThread ? ' has-active-thread' : ''}`} aria-label="Mensagens">
        <aside className="chat-inbox">
          <div className="chat-inbox-heading">
            <div className="chat-inbox-title">
              <h2>Conversas</h2>
              <span aria-label={`${conversations.length + groups.length} conversas`}>{conversations.length + groups.length}</span>
            </div>
            <div className="chat-inbox-actions">
              <button
                type="button"
                className="chat-inbox-refresh"
                onClick={() => void refreshConversations().catch((error) => setInboxError(error.response?.data?.error || 'Não foi possível atualizar as conversas.'))}
                aria-label="Atualizar conversas"
                title="Atualizar"
              >
                ↻
              </button>
              <button
                type="button"
                className="chat-create-group-button"
                onClick={() => {
                  setGroupNameDraft('');
                  setGroupMemberSearch('');
                  setSelectedGroupMembers([]);
                  setGroupCreateError('');
                  setIsCreateGroupOpen(true);
                }}
                disabled={!canSendMessages}
                title={!canSendMessages ? 'Sua conta ainda não pode criar grupos' : 'Criar um grupo'}
              >
                + Grupo
              </button>
            </div>
          </div>
          <div
            className="chat-contact-search-area"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setIsContactSearchFocused(false);
            }}
          >
            <label className="chat-contact-search">
              <span className="sr-only">Buscar pessoas para conversar</span>
              <input
                ref={contactSearchInputRef}
                type="search"
                value={contactSearch}
                onFocus={() => setIsContactSearchFocused(true)}
                onChange={(event) => setContactSearch(event.target.value)}
                placeholder="Buscar nome ou @usuário"
                maxLength={100}
              />
            </label>
            {isContactSearchFocused && !contactSearch.trim() && (
              <div className="chat-followed-suggestions" aria-label="Sugestões de pessoas que você segue">
                <h3>Pessoas que você segue</h3>
                {followedContactSuggestions.map((contact) => (
                  <button
                    type="button"
                    key={`suggestion-${contact.id}`}
                    className="chat-contact-option"
                    onClick={() => selectContact(contact)}
                  >
                    <img src={contact.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                    <span>
                      <strong>{contact.full_name || contact.username}</strong>
                      <small>@{contact.username} · Você segue</small>
                    </span>
                  </button>
                ))}
                {isLoadingFollowedUsers && <p role="status">Carregando sugestões…</p>}
                {followedUsersError && <p role="alert">{followedUsersError}</p>}
                {!isLoadingFollowedUsers && !followedUsersError && !followedContactSuggestions.length && (
                  <p>Você ainda não segue ninguém.</p>
                )}
              </div>
            )}
          </div>
          {inboxError && (
            <p className="chat-inline-error" role="alert">
              {inboxError}
              <button type="button" onClick={() => void refreshConversations().catch((error) => setInboxError(error.response?.data?.error || 'Não foi possível atualizar as conversas.'))}>
                Tentar novamente
              </button>
            </p>
          )}
          <div className="chat-contact-list">
            {contactSearch.trim().length === 1 ? (
              <p className="chat-inbox-empty">Digite pelo menos 2 caracteres para buscar.</p>
            ) : contactSearch.trim().length >= 2 ? (
              isSearchingContacts ? (
                <p className="chat-inbox-empty" role="status">Buscando pessoas…</p>
              ) : contactResults.length ? contactResults.map((contact) => (
                <button
                  type="button"
                  key={contact.id}
                  className={`chat-contact-option${String(activeUserId) === String(contact.id) ? ' is-active' : ''}`}
                  onClick={() => selectContact(contact)}
                >
                  <img src={contact.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                  <span>
                    <strong>{contact.full_name || contact.username}</strong>
                    <small>@{contact.username}{contact.followed_by_user ? ' · Você segue' : ' · Nova conversa'}</small>
                  </span>
                </button>
              )) : (
                <p className="chat-inbox-empty">
                  {inboxError ? 'A busca não foi concluída.' : 'Nenhuma pessoa encontrada.'}
                </p>
              )
            ) : isLoadingInbox ? (
              <p className="chat-inbox-empty">Carregando conversas…</p>
            ) : groups.length || conversations.length ? (
              <>
                {groups.map((group) => {
                  const lastMessagePreview = group.last_message_body
                    || (group.last_message_image_id ? 'Imagem ou GIF' : '')
                    || (group.last_message_review_id ? 'Resenha compartilhada' : '')
                    || (group.last_message_release_id || group.last_message_track_id ? 'Música compartilhada' : 'Inicie a conversa');
                  const messageAuthor = Number(group.last_message_is_mine)
                    ? 'Você: '
                    : group.last_message_sender_name ? `${group.last_message_sender_name}: ` : '';
                  return (
                    <button
                      type="button"
                      key={`group-${group.id}`}
                      className={`chat-contact-option${String(activeGroupId) === String(group.id) ? ' is-active' : ''}`}
                      onClick={() => selectGroup(group)}
                    >
                      <span className="chat-group-avatar" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-7v6m-3-3h6" />
                        </svg>
                      </span>
                      <span>
                        <strong>{group.name}</strong>
                        <small>{messageAuthor}{lastMessagePreview}</small>
                      </span>
                      {Number(group.unread_count) > 0 && (
                        <span className="chat-unread-pill">{Number(group.unread_count) > 99 ? '99+' : group.unread_count}</span>
                      )}
                    </button>
                  );
                })}
                {conversations.map((contact) => {
                  const lastMessagePreview = contact.last_message_body
                    || (contact.last_message_image_id ? 'Imagem ou GIF' : '')
                    || (contact.last_message_review_id ? 'Resenha compartilhada' : 'Nova conversa');
                  return (
                    <button
                      type="button"
                      key={`user-${contact.id}`}
                      className={`chat-contact-option${String(activeUserId) === String(contact.id) ? ' is-active' : ''}`}
                      onClick={() => selectContact(contact)}
                    >
                      <img src={contact.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                      <span>
                        <strong>{contact.full_name || contact.username}</strong>
                        <small>
                          {Number(contact.last_message_is_mine) ? 'Você: ' : ''}
                          {lastMessagePreview}
                        </small>
                      </span>
                      {Number(contact.unread_count) > 0 && (
                        <span className="chat-unread-pill">{Number(contact.unread_count) > 99 ? '99+' : contact.unread_count}</span>
                      )}
                    </button>
                  );
                })}
              </>
            ) : (
              <div className="chat-inbox-empty">
                <strong>Nenhuma conversa ainda</strong>
                <span>Busque alguém ou crie um grupo para começar.</span>
              </div>
            )}
          </div>
        </aside>

        <section className="chat-thread" aria-label={selectedGroup ? `Grupo ${selectedGroup.name}` : selectedContact ? `Conversa com ${selectedContact.full_name || selectedContact.username}` : 'Conversa'}>
          {hasActiveThread ? (
            <>
              <header className="chat-thread-header">
                <button type="button" className="chat-back-button" onClick={closeConversation} aria-label="Voltar para conversas">
                  ←
                </button>
                {selectedGroup ? (
                  <span className="chat-group-avatar is-thread" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-7v6m-3-3h6" />
                    </svg>
                  </span>
                ) : (
                  <img src={selectedContact.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                )}
                <span>
                  <strong>{selectedGroup ? selectedGroup.name : selectedContact.full_name || selectedContact.username}</strong>
                  <small>
                    {selectedGroup
                      ? `${selectedGroup.members?.length || selectedGroup.member_count || 0} participantes`
                      : `@${selectedContact.username}`}
                  </small>
                </span>
                {!selectedGroup && <Link to={`/profile/${selectedContact.id}`} className="chat-profile-link">Perfil</Link>}
              </header>

              <div
                className="chat-message-list"
                ref={messageListRef}
                onScroll={(event) => {
                  const element = event.currentTarget;
                  shouldStickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
                  if (shouldStickToBottom.current) setNewMessageCount(0);
                }}
                aria-live="polite"
              >
                {isLoadingMessages && !messages.length ? (
                  <p className="chat-thread-empty">Carregando mensagens…</p>
                ) : messages.length ? messages.map((message) => {
                  const isMine = Number(message.sender_id) === Number(user.id);
                  return (
                    <article key={message.id} className={`chat-message${isMine ? ' is-mine' : ''}`}>
                      {!isMine && <small className="chat-message-author">{message.sender_full_name || message.sender_username}</small>}
                      {message.body && <p className="chat-message-text">{message.body}</p>}
                      {message.image_url && (
                        <img
                          className="chat-message-image"
                          src={resolveApiAssetUrl(message.image_url)}
                          alt={`Imagem ou GIF enviado por ${message.sender_full_name || message.sender_username}`}
                          loading="lazy"
                        />
                      )}
                      {message.shared_review_id && (
                        <Link
                          className="chat-shared-review"
                          to={`/releases/${message.shared_review_release_id}`}
                          style={{
                            '--review-accent':
                              message.shared_review_release_accent ||
                              message.shared_review_artist_accent ||
                              '#31b6c5',
                          }}
                        >
                          <img
                            src={message.shared_review_release_cover || imagePlaceholder}
                            onError={(event) => handleImageError(event, imagePlaceholder)}
                            alt=""
                          />
                          <span>
                            <small>RESENHA COMPARTILHADA · {message.shared_review_rating}/10</small>
                            <strong>{message.shared_review_release_title}</strong>
                            <span>{message.shared_review_artist_name}</span>
                            <p>{message.shared_review_text || 'Compartilhou uma nota para este lançamento.'}</p>
                            <small>Por {message.shared_review_full_name || message.shared_review_username}</small>
                          </span>
                        </Link>
                      )}
                      {message.shared_review_gif_url && (
                        <ReviewGif src={message.shared_review_gif_url} />
                      )}
                      {(message.shared_release_id || message.shared_track_id) && (
                        <Link className="chat-shared-review chat-shared-music" to={`/releases/${message.shared_release_id || message.shared_track_id}`}>
                          <img src={message.shared_release_cover || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                          <span>
                            <small>{message.shared_track_id ? 'MÚSICA COMPARTILHADA' : 'ÁLBUM COMPARTILHADO'}</small>
                            <strong>{message.shared_track_title || message.shared_release_title}</strong>
                            <span>{message.shared_release_artist_name || 'AeroMusic'}{message.shared_track_release_title ? ` · ${message.shared_track_release_title}` : ''}</span>
                            <p>{message.shared_track_duration || 'Clique para abrir no AeroMusic'}</p>
                          </span>
                        </Link>
                      )}
                      <time dateTime={getDateTimeAttribute(message.created_at)}>{formatDateTime(message.created_at)}</time>
                    </article>
                  );
                }) : (
                  <div className="chat-thread-empty">
                    <span aria-hidden="true">✦</span>
                    <strong>Comece a conversa</strong>
                    <p>Compartilhe uma descoberta musical ou mande um oi.</p>
                    {canSendMessages && (
                      <button type="button" className="secondary-btn" onClick={() => draftInputRef.current?.focus()}>
                        Escrever primeira mensagem
                      </button>
                    )}
                  </div>
                )}
                {newMessageCount > 0 && (
                    <button
                      type="button"
                      className="chat-new-messages"
                      onClick={() => {
                        shouldStickToBottom.current = true;
                        setNewMessageCount(0);
                        messageListRef.current?.scrollTo({
                          top: messageListRef.current.scrollHeight,
                          behavior: 'smooth',
                        });
                      }}
                    >
                      {newMessageCount} nova{newMessageCount === 1 ? '' : 's'} mensagem{newMessageCount === 1 ? '' : 's'} · Ver
                    </button>
                )}
              </div>

              {threadError && <p className="chat-thread-error" role="alert">{threadError}</p>}
              {shareReviewError && <p className="chat-thread-error" role="alert">{shareReviewError}</p>}
              {attachmentError && <p className="chat-thread-error" role="alert">{attachmentError}</p>}

              {shareReviewId && (
                <div className="chat-composer-preview">
                  {isLoadingReview ? (
                    <span>Carregando resenha para compartilhar…</span>
                  ) : sharedReview ? (
                    <div className="chat-share-review-preview">
                      <img src={sharedReview.release_cover || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                      <span>
                        <strong>{sharedReview.release_title}</strong>
                        <small>{sharedReview.artist_name} · nota {sharedReview.rating}/10</small>
                      </span>
                    </div>
                  ) : null}
                  <button type="button" className="ghost-btn compact-btn" onClick={removeSharedReview} aria-label="Remover resenha anexada">
                    ×
                  </button>
                </div>
              )}

              {sharedMusic && (
                <div className="chat-composer-preview">
                  <div className="chat-share-review-preview">
                    <img src={sharedMusic.release.cover_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                    <span><strong>{sharedMusic.track?.title || sharedMusic.release.title}</strong><small>{sharedMusic.track ? 'Música' : 'Álbum'} · {sharedMusic.release.artist_name}</small></span>
                  </div>
                  <button type="button" className="ghost-btn compact-btn" onClick={removeSharedMusic} aria-label="Remover música ou álbum anexado">×</button>
                </div>
              )}

              {attachment && (
                <div className="chat-composer-preview">
                  <img className="chat-attachment-preview" src={attachment.previewUrl} alt="Prévia da imagem ou GIF anexado" />
                  <span>{attachment.file.name}</span>
                  <button
                    type="button"
                    className="ghost-btn compact-btn"
                    onClick={() => { setAttachment(null); setAttachmentError(''); }}
                    aria-label="Remover imagem anexada"
                  >
                    ×
                  </button>
                </div>
              )}

              {canSendMessages ? (
                <form className="chat-composer" onSubmit={sendMessage}>
                  <textarea
                    ref={draftInputRef}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder="Escreva uma mensagem…"
                    maxLength={2000}
                    rows={2}
                    aria-label="Escreva uma mensagem"
                    disabled={isSending}
                  />
                  <div className="chat-composer-footer">
                    <div className="chat-composer-tools">
                      <label className="chat-attach-button" aria-label="Anexar imagem ou GIF" title="Anexar imagem ou GIF">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/gif,image/webp"
                          onChange={handleAttachmentChange}
                          disabled={isSending}
                        />
                        <span aria-hidden="true">▧</span>
                        <span className="chat-attach-label">Imagem / GIF</span>
                      </label>
                      <span className="chat-character-count">{draft.length}/2000</span>
                    </div>
                    <button
                      type="submit"
                      className="chat-send-button"
                      aria-label={isSending ? 'Enviando mensagem' : 'Enviar mensagem'}
                      disabled={isSending || (!draft.trim() && !attachment && !sharedReview && !sharedMusic)}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m22 2-7 20-4-9-9-4Z" />
                        <path d="M22 2 11 13" />
                      </svg>
                      <span className="chat-send-label">{isSending ? 'Enviando…' : 'Enviar'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <p className="chat-readonly-notice" role="status">Sua conta ainda aguarda aprovação. Você pode ler, mas ainda não pode enviar mensagens.</p>
              )}
            </>
          ) : (
            <div className="chat-welcome">
              {threadError && <p className="chat-thread-error" role="alert">{threadError}</p>}
              <span className="chat-welcome-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.5 11.5a8 8 0 0 1-8 8H6l-3 2v-5.5a8 8 0 1 1 17.5-4.5Z" />
                  <path d="M8 11h8M8 14.5h5" />
                </svg>
              </span>
              <h2>Suas conversas, no seu ritmo</h2>
              <p>Escolha uma conversa ou busque alguém para compartilhar álbuns, músicas, resenhas, imagens e GIFs.</p>
              <button
                type="button"
                className="secondary-btn chat-welcome-action"
                onClick={() => contactSearchInputRef.current?.focus()}
              >
                Nova mensagem
              </button>
            </div>
          )}
        </section>
      </section>
      {isCreateGroupOpen && createPortal(
        <div className="chat-group-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isCreatingGroup) setIsCreateGroupOpen(false);
        }}>
          <form
            className="chat-group-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-group-modal-title"
            onSubmit={createGroup}
          >
            <header className="chat-group-modal-header">
              <div>
                <p className="eyebrow">Mensagens em grupo</p>
                <h2 id="chat-group-modal-title">Criar grupo</h2>
              </div>
              <button
                type="button"
                className="chat-group-modal-close"
                aria-label="Fechar criação de grupo"
                onClick={() => setIsCreateGroupOpen(false)}
                disabled={isCreatingGroup}
              >
                ×
              </button>
            </header>
            <label className="chat-group-field">
              <span>Nome do grupo</span>
              <input
                value={groupNameDraft}
                onChange={(event) => setGroupNameDraft(event.target.value)}
                placeholder="Ex.: Fãs de pop"
                maxLength={80}
                required
                autoFocus
              />
            </label>
            <div className="chat-group-member-heading">
              <strong>Participantes</strong>
              <small>{selectedGroupMembers.length}/30 selecionados</small>
            </div>
            {selectedGroupMembers.length > 0 && (
              <div className="chat-group-selected-list" aria-label="Pessoas selecionadas">
                {selectedGroupMembers.map((member) => (
                  <span className="chat-group-selected-member" key={member.id}>
                    <span>{member.full_name || member.username}</span>
                    <button
                      type="button"
                      onClick={() => toggleGroupMember(member)}
                      aria-label={`Remover ${member.full_name || member.username}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <label className="chat-group-field">
              <span>Buscar pessoas para adicionar</span>
              <input
                type="search"
                value={groupMemberSearch}
                onChange={(event) => {
                  setGroupMemberSearch(event.target.value);
                  setGroupCreateError('');
                }}
                placeholder="Buscar nome ou @usuário"
                maxLength={100}
              />
            </label>
            <div className="chat-group-search-results" aria-live="polite">
              {isSearchingGroupMembers || (!groupMemberSearch.trim() && isLoadingFollowedUsers) ? (
                <p role="status">Buscando pessoas…</p>
              ) : groupMemberResults.length ? (
                groupMemberResults.map((member) => {
                  const isSelected = selectedGroupMembers.some((selected) => String(selected.id) === String(member.id));
                  return (
                    <button
                      type="button"
                      key={member.id}
                      className={`chat-group-member-option${isSelected ? ' is-selected' : ''}`}
                      onClick={() => toggleGroupMember(member)}
                      aria-pressed={isSelected}
                    >
                      <img src={member.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                      <span>
                        <strong>{member.full_name || member.username}</strong>
                        <small>@{member.username}{member.followed_by_user ? ' · Você segue' : ''}</small>
                      </span>
                      <span className="chat-group-member-check" aria-hidden="true">{isSelected ? '✓' : '+'}</span>
                    </button>
                  );
                })
              ) : groupMemberSearch.trim().length < 2 ? (
                <p role={followedUsersError ? 'alert' : undefined}>
                  {followedUsersError || (groupMemberSearch.trim()
                    ? 'Digite mais um caractere para buscar outras pessoas.'
                    : 'Você ainda não segue ninguém. Digite um nome ou @usuário para buscar.')}
                </p>
              ) : (
                <p>Nenhuma pessoa encontrada.</p>
              )}
            </div>
            {groupCreateError && <p className="chat-group-create-error" role="alert">{groupCreateError}</p>}
            <footer className="chat-group-modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setIsCreateGroupOpen(false)} disabled={isCreatingGroup}>
                Cancelar
              </button>
              <button type="submit" className="chat-send-button" disabled={isCreatingGroup || !groupNameDraft.trim() || !selectedGroupMembers.length}>
                {isCreatingGroup ? 'Criando…' : 'Criar grupo'}
              </button>
            </footer>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
}

function ArtistDetailPage() {
  const { artistId } = useParams();
  const { user } = useAuth();
  const setShellAccent = useContext(ShellAccentContext);
  const [artistData, setArtistData] = useState(null);
  const artistBannerUrl = artistData?.artist?.banner_url || artistData?.artist?.image_url || '';

  useEffect(() => {
    api.get(`/artists/${artistId}`).then((res) => setArtistData(res.data)).catch(console.error);
  }, [artistId]);

  useEffect(() => {
    setShellAccent(artistData?.artist?.accent_color || '');
    return () => setShellAccent('');
  }, [artistData?.artist?.accent_color, setShellAccent]);

  if (!artistData) return <div className="loading-panel">Carregando artista…</div>;

  const artistReleases = artistData.releases || [];
  const releaseTypeOf = (release) => String(release.release_type || '').trim().toLowerCase();
  const byReleaseDateDesc = (first, second) => (
    String(second.release_date || '').localeCompare(String(first.release_date || ''))
    || (Number(second.id) - Number(first.id))
  );
  const albums = artistReleases.filter((release) => releaseTypeOf(release) === 'album').sort(byReleaseDateDesc);
  const eps = artistReleases.filter((release) => releaseTypeOf(release) === 'ep').sort(byReleaseDateDesc);
  const singles = artistReleases.filter((release) => releaseTypeOf(release) === 'single').sort(byReleaseDateDesc);
  const popularAlbums = [...albums]
    .filter((release) => Number(release.review_count || 0) > 0)
    .sort((first, second) => (
      Number(second.review_count || 0) - Number(first.review_count || 0)
      || Number(second.avg_rating || 0) - Number(first.avg_rating || 0)
      || String(first.title || '').localeCompare(String(second.title || ''))
    ))
    .slice(0, 3);
  const releaseGroups = [
    { key: 'albums', title: 'Álbuns', releases: albums },
    { key: 'eps', title: 'EPs', releases: eps },
    { key: 'singles', title: 'Singles', releases: singles },
  ].filter((group) => group.releases.length > 0);

  const accentStyle = artistData.artist.accent_color
    ? { '--artist-accent': artistData.artist.accent_color }
    : undefined;

  return (
    <div className="content-stack artist-detail-page" style={accentStyle}>
      <div className="artist-hero glass-panel">
        <ArtworkBackdrop src={artistBannerUrl || getArtistFallbackImage(artistData.artist)} className="artist-hero-artwork-glow" />
        <img
          className="artist-hero-media"
          src={artistBannerUrl || getArtistFallbackImage(artistData.artist)}
          onError={(event) => handleImageError(event, getArtistFallbackImage(artistData.artist))}
          alt=""
          aria-hidden="true"
        />
        <div className="artist-header-copy">
          <img src={artistData.artist.image_url || getArtistFallbackImage(artistData.artist)} onError={(event) => handleImageError(event, getArtistFallbackImage(artistData.artist))} alt={artistData.artist.name} />
          <div>
            <p className="eyebrow">Artista</p>
            <h1>{artistData.artist.name}</h1>
            <p className="artist-header-meta">
              {artistData.genres.join(', ') || 'Artista independente'}
              <span aria-hidden="true"> • </span>
              {artistData.releases.length} {artistData.releases.length === 1 ? 'lançamento' : 'lançamentos'}
            </p>
          </div>
        </div>
      </div>

      <div className="artist-toolbar">
        <a className="artist-main-action" href="#artist-discography">
          <span aria-hidden="true">▶</span>
          Ver discografia
        </a>
        <ArtistFollowButton artistId={artistData.artist.id} />
        {user?.role === 'ADMIN' && (
          <Link to={`/admin?editArtist=${artistData.artist.id}`} className="theme-toggle edit-release-action">
            Editar perfil
          </Link>
        )}
      </div>

      <section className="artist-discography" id="artist-discography">
        {popularAlbums.length > 0 && (
          <section className="artist-popular-releases" aria-label="Lançamentos populares">
            <div className="artist-section-heading">
              <p className="eyebrow">Conheça a discografia</p>
              <h2>Lançamentos populares</h2>
            </div>
            <PopularReleaseList releases={popularAlbums} />
          </section>
        )}
        {artistReleases.length ? (
          <div className="artist-release-list">
            {releaseGroups.map((group) => (
              <section key={group.key} className="artist-release-group">
                <div className="artist-section-heading artist-release-group-heading">
                  <h3>{group.title}</h3>
                </div>
                <ReleaseCarousel releases={group.releases} />
              </section>
            ))}
          </div>
        ) : (
          <p className="artist-empty-state">Este artista ainda não tem lançamentos cadastrados.</p>
        )}
      </section>

      <section className="artist-about" id="artist-about">
        <p className="eyebrow">Sobre</p>
        <h2>{artistData.artist.name}</h2>
        <p>{artistData.artist.bio || 'Biografia ainda não cadastrada.'}</p>
      </section>
    </div>
  );
}

function ReleaseCard({ release, showListen = false, showRating = false }) {
  const releaseArtistNames = [
    release.artist_name,
    ...(release.featured_artists || []).map((artist) => artist.name),
  ].filter((name, index, names) => name && names.indexOf(name) === index);

  const hasRating = Number(release.review_count || 0) > 0 && release.avg_rating !== null && release.avg_rating !== undefined;

  return (
    <Link
      to={`/releases/${release.id}`}
      className="release-card glass-panel"
      style={{ '--release-accent': release.accent_color || release.artist_accent_color || '#31b6c5' }}
    >
      <img src={release.cover_url || getReleaseFallbackImage(release)} onError={(event) => handleImageError(event, getReleaseFallbackImage(release))} alt={release.title} />
      <div className="release-meta">
        <span>{release.release_type}</span>
        <h3>{release.title}</h3>
        <p>{releaseArtistNames.join(' feat. ') || 'Artista'}</p>
        <small>{formatDate(release.release_date) || 'Data não informada'}</small>
        {showRating && (
          <span className="release-card-rating" aria-label={hasRating ? `Média de nota ${Number(release.avg_rating).toFixed(1)}` : 'Sem avaliações'}>
            <span aria-hidden="true">★</span>
            {hasRating ? Number(release.avg_rating).toFixed(1) : 'Sem avaliações'}
            {hasRating && <small>{Number(release.review_count)} {Number(release.review_count) === 1 ? 'avaliação' : 'avaliações'}</small>}
          </span>
        )}
        {showListen && <span className="listen-album-btn"><span aria-hidden="true">▶</span> Ouvir álbum</span>}
      </div>
    </Link>
  );
}

function PopularReleaseList({ releases }) {
  return (
    <div className="artist-popular-release-list">
      {releases.map((release, index) => {
        const artistNames = [
          release.artist_name,
          ...(release.featured_artists || []).map((artist) => artist.name),
        ].filter((name, nameIndex, names) => name && names.indexOf(name) === nameIndex);
        const hasRating = Number(release.review_count || 0) > 0
          && release.avg_rating !== null
          && release.avg_rating !== undefined;

        return (
          <Link
            key={release.id}
            to={`/releases/${release.id}`}
            className="artist-release-row"
            style={{ '--release-accent': release.accent_color || release.artist_accent_color || '#31b6c5' }}
          >
            <span className="artist-release-rank">{index + 1}</span>
            <img
              src={release.cover_url || getReleaseFallbackImage(release)}
              onError={(event) => handleImageError(event, getReleaseFallbackImage(release))}
              alt=""
            />
            <span className="artist-release-copy">
              <strong>{release.title}</strong>
              <small>
                {artistNames.join(' feat. ') || 'Artista'}
                <span aria-hidden="true">•</span>
                {formatDate(release.release_date) || 'Data não informada'}
                {hasRating && (
                  <>
                    <span aria-hidden="true">•</span>
                    ★ {Number(release.avg_rating).toFixed(1)}
                  </>
                )}
              </small>
            </span>
            <span className="artist-release-open" aria-hidden="true">Abrir ›</span>
          </Link>
        );
      })}
    </div>
  );
}

function ReleaseCarousel({ releases }) {
  const trackRef = useRef(null);
  const dragRef = useRef({ isDragging: false, didDrag: false, startX: 0, startScrollLeft: 0 });
  const [canScroll, setCanScroll] = useState(false);

  const updateCanScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanScroll(track.scrollWidth > track.clientWidth + 1);
  }, []);

  useEffect(() => {
    updateCanScroll();
    window.addEventListener('resize', updateCanScroll);
    return () => window.removeEventListener('resize', updateCanScroll);
  }, [updateCanScroll, releases]);

  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.max(track.clientWidth * 0.75, 220), behavior: 'smooth' });
  };

  const handlePointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragRef.current = {
      isDragging: true,
      didDrag: false,
      startX: event.clientX,
      startScrollLeft: trackRef.current.scrollLeft,
    };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag.isDragging) return;
    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 5) drag.didDrag = true;
    if (drag.didDrag) {
      event.preventDefault();
      trackRef.current.scrollLeft = drag.startScrollLeft - distance;
    }
  };

  const stopDrag = () => {
    dragRef.current.isDragging = false;
    if (dragRef.current.didDrag) {
      window.setTimeout(() => {
        dragRef.current.didDrag = false;
      }, 0);
    }
  };

  return (
    <div className="genre-carousel release-carousel">
      <div
        ref={trackRef}
        className="genre-track release-track"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onPointerLeave={() => {
          if (!dragRef.current.isDragging) return;
          stopDrag();
          dragRef.current.didDrag = false;
        }}
        onClickCapture={(event) => {
          if (!dragRef.current.didDrag) return;
          event.preventDefault();
          event.stopPropagation();
          dragRef.current.didDrag = false;
        }}
        onScroll={updateCanScroll}
      >
        {releases.map((release) => (
          <ReleaseCard key={release.id} release={release} showRating />
        ))}
      </div>
      {canScroll && (
        <div className="genre-controls release-carousel-controls">
          <button type="button" aria-label="Ver lançamentos anteriores" onClick={() => scroll(-1)}>‹</button>
          <button type="button" aria-label="Ver mais lançamentos" onClick={() => scroll(1)}>›</button>
        </div>
      )}
    </div>
  );
}

function ArtistCard({ artist }) {
  const releaseCount = Number(artist.release_count || 0);

  return (
    <Link
      to={`/artists/${artist.id}`}
      className="artist-card"
      style={artist.accent_color ? { '--artist-accent': artist.accent_color } : undefined}
    >
      <img src={artist.image_url || getArtistFallbackImage(artist)} onError={(event) => handleImageError(event, getArtistFallbackImage(artist))} alt={artist.name} />
      <div>
        <h3>{artist.name}</h3>
        <p>{artist.genre_names || artist.genre || 'Artista independente'}</p>
        <small>{releaseCount} {releaseCount === 1 ? 'lançamento' : 'lançamentos'}</small>
      </div>
    </Link>
  );
}

function ReleaseDetailPage() {
  const { releaseId } = useParams();
  const { user } = useAuth();
  const { registerAlbum, selectTrack, minimizePlayer, currentTrack: globalCurrentTrack } = useContext(AlbumVideoPlayerContext);
  const setShellAccent = useContext(ShellAccentContext);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [releaseInfo, setReleaseInfo] = useState(null);
  const [releaseLoadError, setReleaseLoadError] = useState('');
  const [isLoadingRelease, setIsLoadingRelease] = useState(true);
  const [reviewText, setReviewText] = useState('');
  const [reviewGifUrl, setReviewGifUrl] = useState('');
  const [rating, setRating] = useState(8);
  const [trackRatings, setTrackRatings] = useState({});
  const [message, setMessage] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeletingRelease, setIsDeletingRelease] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [isUploadingReviewGif, setIsUploadingReviewGif] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [preSaved, setPreSaved] = useState(false);
  const [playlists, setPlaylists] = useState([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('');
  const [playlistTrackIds, setPlaylistTrackIds] = useState(new Set());
  const [pendingPlaylistTrackIds, setPendingPlaylistTrackIds] = useState(new Set());
  const [playlistActionMessage, setPlaylistActionMessage] = useState('');
  const [trackActionMessage, setTrackActionMessage] = useState('');
  const [favoriteTrackIds, setFavoriteTrackIds] = useState([]);
  const [openLyricsTrackId, setOpenLyricsTrackId] = useState(null);
  const [lyricsDisplayMode, setLyricsDisplayMode] = useState('lyrics');
  const [activeVideoTrackId, setActiveVideoTrackId] = useState(null);
  const videoSectionRef = useRef(null);
  const releaseCoverUrl = releaseInfo?.release
    ? releaseInfo.release.cover_url || getReleaseFallbackImage(releaseInfo.release)
    : '';
  const releaseAccent = releaseInfo?.release?.accent_color || releaseInfo?.release?.artist_accent_color || '';
  const videoTracks = (releaseInfo?.tracks || []).filter((track) => getYoutubeVideoId(track.youtube_url || ''));

  useEffect(() => {
    if (!releaseInfo?.release || !videoTracks.length) return;
    registerAlbum(videoTracks.map((track) => ({
      id: track.id,
      releaseId: String(releaseId),
      videoId: getYoutubeVideoId(track.youtube_url || ''),
      title: track.title,
      trackNumber: track.track_number,
      artistName: releaseInfo.release.artist_name,
      releaseTitle: releaseInfo.release.title,
      coverUrl: releaseInfo.release.cover_url || getReleaseFallbackImage(releaseInfo.release),
      accentColor: releaseAccent || '#31b6c5',
    })), activeVideoTrackId);
  }, [releaseId, releaseInfo, activeVideoTrackId, registerAlbum]);

  const openReviewModal = useCallback(() => {
    const existingReview = releaseInfo?.reviews?.find(
      (review) => Number(review.user_id) === Number(user?.id)
    );
    setRating(existingReview ? Number(existingReview.rating) : 8);
    setReviewText(existingReview?.review_text || '');
    setReviewGifUrl(existingReview?.gif_url || '');
    setTrackRatings(Object.fromEntries(
      (existingReview?.track_ratings || []).map((item) => [String(item.track_id), String(item.rating)])
    ));
    setMessage('');
    setIsReviewModalOpen(true);
  }, [releaseInfo, user]);

  useEffect(() => {
    setShellAccent(releaseAccent);
    return () => setShellAccent('');
  }, [releaseAccent, setShellAccent]);

  const load = async (isCurrent = () => true) => {
    setReleaseLoadError('');
    setIsLoadingRelease(true);
    try {
      const releaseRes = await api.get(`/releases/${releaseId}`);
      const data = releaseRes.data;
      if (!data?.release || !Array.isArray(data.tracks) || !Array.isArray(data.reviews)) {
        throw new Error('Os dados deste álbum estão incompletos.');
      }
      if (!isCurrent()) return;

      setReleaseInfo({
        ...data,
        release: {
          ...data.release,
          featured_artists: Array.isArray(data.release.featured_artists) ? data.release.featured_artists : [],
        },
      });

      if (user) {
        const [playlistsRes, profileRes, preSaveRes] = await Promise.all([
          api.get('/playlists').catch(() => ({ data: [] })),
          api.get(`/profile/${user.id}`).catch(() => ({ data: { favorites: [] } })),
          api.get(`/pre-saves/${releaseId}`).catch(() => ({ data: { saved: false } })),
        ]);
        if (!isCurrent()) return;

        const playlistsData = Array.isArray(playlistsRes.data) ? playlistsRes.data : [];
        const favoriteData = Array.isArray(profileRes.data?.favorites) ? profileRes.data.favorites : [];
        setPlaylists(playlistsData);
        setSelectedPlaylistId(playlistsData[0]?.id || '');
        setFavoriteTrackIds(favoriteData.map((item) => item.track_id));
        setPreSaved(Boolean(preSaveRes.data?.saved));
      }
    } catch (error) {
      console.error('Falha ao carregar o álbum.', error);
      if (isCurrent()) {
        setReleaseInfo(null);
        setReleaseLoadError(error.response?.data?.error || error.message || 'Não foi possível carregar este álbum.');
      }
    } finally {
      if (isCurrent()) setIsLoadingRelease(false);
    }
  };

  useEffect(() => {
    let active = true;
    setReleaseInfo(null);
    void load(() => active);
    return () => { active = false; };
  }, [releaseId, user?.id]);

  useEffect(() => {
    if (!selectedPlaylistId) {
      setPlaylistTrackIds(new Set());
      setPendingPlaylistTrackIds(new Set());
      return undefined;
    }
    setPendingPlaylistTrackIds(new Set());
    let active = true;
    api.get(`/playlists/${selectedPlaylistId}`)
      .then((response) => {
        if (active) setPlaylistTrackIds(new Set((response.data?.tracks || []).map((track) => Number(track.track_id))));
      })
      .catch(() => {
        if (active) setPlaylistTrackIds(new Set());
      });
    return () => {
      active = false;
    };
  }, [selectedPlaylistId]);

  useEffect(() => {
    if (!releaseInfo || !isAccountApproved(user) || searchParams.get('review') !== '1') return;
    openReviewModal();
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete('review');
    setSearchParams(nextSearchParams, { replace: true });
  }, [releaseInfo, user, searchParams, setSearchParams, openReviewModal]);

  useEffect(() => {
    setOpenLyricsTrackId(null);
    setLyricsDisplayMode('lyrics');
  }, [releaseId]);

  useEffect(() => {
    if (!openLyricsTrackId) return undefined;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpenLyricsTrackId(null);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [openLyricsTrackId]);

  const togglePreSave = async () => {
    if (!user) return;
    const res = await api.post(`/pre-saves/${releaseId}`);
    setPreSaved(Boolean(res.data.saved));
  };

  const toggleFavoriteTrack = async (trackId) => {
    if (!user) return;
    const res = await api.post(`/favorites/${trackId}`);
    setFavoriteTrackIds((prev) => (res.data.favorite ? [...new Set([...prev, trackId])] : prev.filter((id) => id !== trackId)));
  };

  const addTrackToPlaylist = async (trackId) => {
    if (!user) return;
    if (!selectedPlaylistId) {
      setPlaylistActionMessage('Crie uma playlist no seu perfil antes de adicionar músicas.');
      return;
    }

    const normalizedTrackId = Number(trackId);
    if (playlistTrackIds.has(normalizedTrackId) || pendingPlaylistTrackIds.has(normalizedTrackId)) return;

    // Atualização otimista: o check aparece sem esperar a resposta da API.
    setPlaylistTrackIds((current) => new Set([...current, normalizedTrackId]));
    setPendingPlaylistTrackIds((current) => new Set([...current, normalizedTrackId]));
    setPlaylistActionMessage('✓ Música adicionada à playlist.');
    try {
      const response = await api.post(`/playlists/${selectedPlaylistId}/tracks`, { track_id: trackId });
      setPlaylistActionMessage(response.data.added ? '✓ Música adicionada à playlist.' : '✓ Essa música já está na playlist.');
    } catch (error) {
      setPlaylistTrackIds((current) => {
        const next = new Set(current);
        next.delete(normalizedTrackId);
        return next;
      });
      setPlaylistActionMessage(error.response?.data?.error || 'Não foi possível adicionar a música.');
    } finally {
      setPendingPlaylistTrackIds((current) => {
        const next = new Set(current);
        next.delete(normalizedTrackId);
        return next;
      });
    }
  };

  const copyTrackContent = async (content, successMessage) => {
    if (!navigator.clipboard?.writeText) {
      setTrackActionMessage('A cópia não está disponível neste navegador ou conexão.');
      return;
    }

    try {
      await navigator.clipboard.writeText(content);
      setTrackActionMessage(successMessage);
    } catch {
      setTrackActionMessage('Não foi possível copiar. Verifique a permissão de área de transferência do navegador.');
    }
  };

  const updateTrackRating = (trackId, value) => {
    setTrackRatings((current) => {
      const next = { ...current };
      if (value === '') {
        delete next[String(trackId)];
      } else {
        next[String(trackId)] = value;
      }
      return next;
    });
  };

  const submitReview = async (event) => {
    event.preventDefault();
    setIsSubmittingReview(true);
    setMessage('');
    try {
      await api.post('/reviews', {
        release_id: Number(releaseId),
        rating,
        review_text: reviewText,
        gif_url: reviewGifUrl,
        track_ratings: Object.entries(trackRatings).map(([trackId, trackRating]) => ({
          track_id: Number(trackId),
          rating: Number(trackRating),
        })),
      });
      setMessage('Avaliação publicada com sucesso.');
      setReviewText('');
      setReviewGifUrl('');
      setTrackRatings({});
      setIsReviewModalOpen(false);
      await load();
    } catch (error) {
      setMessage(error.response?.data?.error || 'Não foi possível publicar a avaliação.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const uploadReviewGif = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.type !== 'image/gif') {
      setMessage('Selecione um arquivo GIF válido.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMessage('O GIF deve ter no máximo 10 MB.');
      return;
    }

    setMessage('');
    setIsUploadingReviewGif(true);
    try {
      setReviewGifUrl(await uploadImage(file));
    } catch (error) {
      setMessage(error.response?.data?.error || 'Não foi possível enviar o GIF.');
    } finally {
      setIsUploadingReviewGif(false);
    }
  };

  const handleReviewLikeChange = (reviewId, liked, likeCount) => {
    setReleaseInfo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        reviews: prev.reviews.map((review) => {
          if (review.id !== reviewId) return review;
          return {
            ...review,
            like_count: likeCount,
            liked_by_user: liked,
          };
        }),
      };
    });
  };

  const handleReviewUpdated = (updatedReview) => {
    setReleaseInfo((current) => current ? ({
      ...current,
      reviews: current.reviews.map((review) => (
        String(review.id) === String(updatedReview.id) ? updatedReview : review
      )),
    }) : current);
  };

  const handleReviewDeleted = (reviewId) => {
    setReleaseInfo((current) => current ? ({
      ...current,
      reviews: current.reviews.filter((review) => String(review.id) !== String(reviewId)),
    }) : current);
  };

  if (!releaseInfo) {
    return (
      <div className="loading-panel" role={releaseLoadError ? 'alert' : 'status'}>
        {releaseLoadError || (isLoadingRelease ? 'Carregando álbum…' : 'Não foi possível carregar este álbum.')}
      </div>
    );
  }

  const { release, tracks, reviews } = releaseInfo;
  const canWrite = isAccountApproved(user);
  const selectedLyricsTrack = tracks.find((track) => track.id === openLyricsTrackId);
  const activeVideoTrack = videoTracks.find((track) => track.id === globalCurrentTrack?.id)
    || videoTracks.find((track) => track.id === activeVideoTrackId)
    || videoTracks[0];
  const playTrack = (track) => {
    if (!getYoutubeVideoId(track.youtube_url || '')) return;
    setActiveVideoTrackId(track.id);
    selectTrack(track.id);
    window.requestAnimationFrame(() => {
      videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };
  const closeTrackOptions = (event) => {
    const options = event.currentTarget.closest('details');
    if (options) options.open = false;
  };
  const handleTrackOptionsToggle = (event) => {
    const options = event.currentTarget;
    const menu = options.querySelector('.track-options-popover');
    if (!menu) return;
    if (!options.open) {
      ['top', 'bottom', 'left', 'right', 'max-height', 'max-width'].forEach((property) => {
        menu.style.removeProperty(property);
      });
      return;
    }

    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    const viewportWidth = window.visualViewport?.width || window.innerWidth;
    menu.style.maxHeight = `${Math.max(0, viewportHeight - 24)}px`;
    menu.style.maxWidth = `${Math.max(0, Math.min(280, viewportWidth - 24))}px`;
    requestAnimationFrame(() => {
      if (!options.open) return;
      const summary = options.querySelector('summary');
      if (!summary) return;

      const optionsRect = options.getBoundingClientRect();
      const anchorRect = summary.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      const spaceBelow = viewportHeight - anchorRect.bottom;
      const spaceAbove = anchorRect.top;
      const openAbove = menuRect.height + 16 > spaceBelow && spaceAbove > spaceBelow;
      const desiredTop = openAbove ? anchorRect.top - menuRect.height - 8 : anchorRect.bottom + 8;
      const maxTop = Math.max(12, viewportHeight - menuRect.height - 12);
      const viewportTop = Math.min(Math.max(12, desiredTop), maxTop);
      const maxLeft = Math.max(12, viewportWidth - menuRect.width - 12);
      const desiredLeft = anchorRect.right - menuRect.width;
      const viewportLeft = Math.min(Math.max(12, desiredLeft), maxLeft);

      menu.style.top = `${viewportTop - optionsRect.top}px`;
      menu.style.bottom = 'auto';
      menu.style.left = `${viewportLeft - optionsRect.left}px`;
      menu.style.right = 'auto';
    });
  };
  const toggleTrackLyrics = (track) => {
    if (openLyricsTrackId === track.id) {
      setOpenLyricsTrackId(null);
      return;
    }
    minimizePlayer();
    setLyricsDisplayMode(track.lyrics ? 'lyrics' : 'translation');
    setOpenLyricsTrackId(track.id);
  };
  const isFutureRelease = new Date(release.release_date) > new Date();
  const formattedReleaseDate = formatDate(release.release_date) || 'Data indisponível';

  const deleteRelease = async () => {
    const confirmed = window.confirm(
      `Excluir "${release.title}"? As faixas, avaliações, curtidas, favoritos e vínculos em playlists também serão removidos. Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setDeleteError('');
    setIsDeletingRelease(true);
    try {
      await api.delete(`/releases/${release.id}`);
      navigate('/admin', { replace: true });
    } catch (error) {
      setDeleteError(error.response?.data?.error || 'Não foi possível excluir o lançamento. Tente novamente.');
    } finally {
      setIsDeletingRelease(false);
    }
  };

  return (
    <div
      className="content-stack release-view"
      style={{ '--release-accent': releaseAccent || '#31b6c5' }}
    >
      <div className="release-detail glass-panel">
        <ArtworkBackdrop src={releaseCoverUrl} className="release-artwork-backdrop" />
        <img src={releaseCoverUrl} onError={(event) => handleImageError(event, getReleaseFallbackImage(release))} alt={release.title} />
        <div className="release-copy-wrap">
          <p className="eyebrow">{release.release_type}</p>
          <h1>{release.title}</h1>
          <Link to={`/artists/${release.artist_id}`} className="release-artist-link">
            {release.artist_name}
          </Link>
          {(release.featured_artists || []).length > 0 && (
            <p className="release-featured-artists">
              feat. {release.featured_artists.map((artist, index) => (
                <span key={artist.id}>
                  {index > 0 ? ', ' : ''}
                  <Link to={`/artists/${artist.id}`}>{artist.name}</Link>
                </span>
              ))}
            </p>
          )}

          <div className="stats-row">
            <div className="stat-pill">
              <span className="stat-label">Lançamento</span>
              <strong>{formattedReleaseDate}</strong>
            </div>
            <div className="stat-pill">
              <span className="stat-label">Média</span>
              <strong>{Number(release.avg_rating || 0).toFixed(1)}</strong>
            </div>
            <div className="stat-pill">
              <span className="stat-label">Avaliações</span>
              <strong>{release.review_count || 0}</strong>
            </div>
          </div>

          <p className="release-description">
            {release.description || 'A biografia deste álbum ainda não foi cadastrada.'}
          </p>

          <div className="action-row">
            {canWrite && (
              <button className="secondary-btn" onClick={openReviewModal} type="button">
                Avaliar
              </button>
            )}
            {videoTracks.length > 0 && (
              <button
                type="button"
                className="track-link-btn release-videos-link"
                onClick={() => videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              >
                ▶ Clipes <span>{videoTracks.length}</span>
              </button>
            )}
            {canWrite && (
              <button
                className="track-link-btn share-action-btn"
                type="button"
                aria-label="Compartilhar lançamento no chat"
                onClick={() => navigate(`/chat?release=${release.id}`)}
              >
                <ShareActionIcon />
              </button>
            )}
            {/* {canWrite && (
              <button className="primary-btn" onClick={togglePreSave} type="button">
                {preSaved ? 'Remover pré-save' : isFutureRelease ? 'Pré-salvar lançamento' : 'Salvar lançamento'}
              </button>
            )} */}
            {user?.role === 'ADMIN' && (
              <Link to={`/admin?editRelease=${release.id}`} className="secondary-btn edit-release-action">
                <EditActionIcon />
              </Link>
            )}
            {user?.role === 'ADMIN' && (
              <button
                type="button"
                className="secondary-btn"
                onClick={deleteRelease}
                disabled={isDeletingRelease}
                aria-label={`Excluir ${release.title}`}
              >
                {isDeletingRelease ? 'Excluindo…' : 'Excluir lançamento'}
              </button>
            )}
          </div>
          {deleteError && <p className="error-text" role="alert">{deleteError}</p>}
        </div>
      </div>

      {activeVideoTrack && (
        <section className="album-videos-section" ref={videoSectionRef} aria-labelledby="album-videos-title">
          <div className="album-videos-heading">
            <div>
              <p className="eyebrow">Assista ao álbum</p>
              <h2 id="album-videos-title">Videoclipes</h2>
            </div>
            <span>{videoTracks.length} {videoTracks.length === 1 ? 'vídeo' : 'vídeos'}</span>
          </div>
          <div className="album-videos-player-layout">
            <div className="album-video-player">
              <div className="album-video-frame" id="album-video-frame" />
              <div className="album-video-caption">
                <div>
                  <span>Clipe selecionado</span>
                  <h3>{activeVideoTrack.title}</h3>
                  <p>{release.artist_name} · {release.title}</p>
                </div>
                <span className="album-video-track-number">Faixa {activeVideoTrack.track_number}</span>
              </div>
            </div>
            <div className="album-video-list" aria-label="Videoclipes deste álbum">
              {videoTracks.map((track) => {
                const videoId = getYoutubeVideoId(track.youtube_url);
                const isActive = track.id === activeVideoTrack.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`album-video-option${isActive ? ' is-active' : ''}`}
                    onClick={() => {
                      setActiveVideoTrackId(track.id);
                      selectTrack(track.id);
                    }}
                    aria-pressed={isActive}
                  >
                    <span className="album-video-thumbnail">
                      <img src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`} alt="" loading="lazy" />
                      <span aria-hidden="true">▶</span>
                    </span>
                    <span className="album-video-option-copy">
                      <strong>{track.title}</strong>
                      <small>Faixa {track.track_number}{track.duration ? ` · ${track.duration}` : ''}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="subsection album-tracklist-panel">
        <div className="section-heading-row">
          <h3>Lista de faixas</h3>
          <div className="tracklist-playlist-control">
            {canWrite && playlists.length > 0 && (
              <label>
                <span>Adicionar em</span>
                <select value={selectedPlaylistId} onChange={(event) => setSelectedPlaylistId(event.target.value)}>
                  {playlists.map((playlist) => (
                    <option key={playlist.id} value={playlist.id}>{playlist.name}</option>
                  ))}
                </select>
              </label>
            )}
            {canWrite && playlists.length === 0 && (
              <Link to={`/profile/${user.id}?tab=playlists`} className="tracklist-create-playlist">Criar playlist</Link>
            )}
            <span>{tracks.length} faixas</span>
          </div>
        </div>
        {playlistActionMessage && <p className="playlist-action-message" role="status">{playlistActionMessage}</p>}
        {trackActionMessage && <p className="playlist-action-message" role="status">{trackActionMessage}</p>}
        <div className="tracklist">
          {tracks.map((track) => {
            const isLyricsOpen = openLyricsTrackId === track.id;
            const isTrackInSelectedPlaylist = playlistTrackIds.has(Number(track.id));
            const isAddingToPlaylist = pendingPlaylistTrackIds.has(Number(track.id));
            const trackRatingCount = Number(track.track_rating_count || 0);
            const trackRatingAverage = trackRatingCount ? Number(track.track_rating_avg || 0) : null;
            return (
              <div key={track.id} className={`track-item glass-panel ${isLyricsOpen ? 'is-open' : ''}`}>
                <div className="track-row-main">
                  <span className="track-number">{track.track_number}</span>
                  <div className="track-main">
                    <div className="track-text-block">
                      <strong>{renderTrackTitle(track)}</strong>
                      <span className="track-duration-row">
                        {Boolean(track.explicit) && (
                          <span className="explicit-tag" aria-label="Conteúdo explícito" title="Conteúdo explícito">
                            E
                          </span>
                        )}
                        <small>{track.duration}</small>
                      </span>
                    </div>
                  </div>
                  <div className="track-actions">
                    {canWrite && (
                      <button
                        type="button"
                        className={`ghost-btn track-like-btn${favoriteTrackIds.includes(track.id) ? ' is-favorite' : ''}`}
                        aria-label={favoriteTrackIds.includes(track.id) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                        aria-pressed={favoriteTrackIds.includes(track.id)}
                        onClick={() => toggleFavoriteTrack(track.id)}
                      >
                        {favoriteTrackIds.includes(track.id) ? '♥' : '♡'}
                      </button>
                    )}
                    {(track.lyrics || track.translation) && (
                      <button
                        type="button"
                        className="track-action-icon track-lyrics-btn"
                        aria-label={`Ver letra de ${track.title}`}
                        aria-expanded={isLyricsOpen}
                        title="Ver letra"
                        onClick={() => toggleTrackLyrics(track)}
                      >
                        Aa
                      </button>
                    )}
                    {(track.youtube_url || track.lyrics || track.translation || canWrite) && (
                      <details className="track-options" onToggle={handleTrackOptionsToggle}>
                        <summary className="track-action-icon" aria-label={`Opções para ${track.title}`} title="Opções">
                          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                            <circle cx="5" cy="12" r="1.7" />
                            <circle cx="12" cy="12" r="1.7" />
                            <circle cx="19" cy="12" r="1.7" />
                          </svg>
                        </summary>
                        <div className="review-extra-actions-menu track-options-popover">
                          {track.youtube_url && (
                            getYoutubeVideoId(track.youtube_url) ? (
                              <button type="button" onClick={(event) => { closeTrackOptions(event); playTrack(track); }}>
                                Assistir clipe
                              </button>
                            ) : (
                              <a href={track.youtube_url} target="_blank" rel="noreferrer" onClick={closeTrackOptions}>
                                Abrir link
                              </a>
                            )
                          )}
                          <button
                            type="button"
                            onClick={(event) => {
                              closeTrackOptions(event);
                              void copyTrackContent(track.title, 'Nome da faixa copiado.');
                            }}
                          >
                            Copiar nome da faixa
                          </button>
                          {track.youtube_url && (
                            <button
                              type="button"
                              onClick={(event) => {
                                closeTrackOptions(event);
                                void copyTrackContent(track.youtube_url, 'Link do YouTube copiado.');
                              }}
                            >
                              Copiar link do YouTube
                            </button>
                          )}
                          {track.lyrics && (
                            <button
                              type="button"
                              onClick={(event) => {
                                closeTrackOptions(event);
                                void copyTrackContent(track.lyrics, 'Letra original copiada.');
                              }}
                            >
                              Copiar letra original
                            </button>
                          )}
                          {track.translation && (
                            <button
                              type="button"
                              onClick={(event) => {
                                closeTrackOptions(event);
                                void copyTrackContent(track.translation, 'Tradução copiada.');
                              }}
                            >
                              Copiar tradução
                            </button>
                          )}
                          {canWrite && (
                            <button
                              type="button"
                              onClick={(event) => {
                                closeTrackOptions(event);
                                void addTrackToPlaylist(track.id);
                              }}
                              disabled={isTrackInSelectedPlaylist || isAddingToPlaylist}
                            >
                              {isTrackInSelectedPlaylist ? 'Na playlist selecionada' : 'Adicionar à playlist'}
                            </button>
                          )}
                        </div>
                      </details>
                    )}
                    {canWrite && (
                      <button
                        type="button"
                        className="track-action-icon track-share-btn"
                        onClick={() => navigate(`/chat?track=${track.id}&release=${release.id}`)}
                        aria-label={`Compartilhar ${track.title}`}
                        title="Compartilhar música"
                      >
                        <ShareActionIcon />
                      </button>
                    )}
                  </div>
                  <div
                    className="track-rating-summary"
                    aria-label={trackRatingCount
                      ? `Média ${trackRatingAverage.toFixed(1)} de 10, ${trackRatingCount} ${trackRatingCount === 1 ? 'avaliação' : 'avaliações'}`
                      : 'Esta faixa ainda não tem avaliações'}
                  >
                    {trackRatingCount ? (
                      <RatingBadge value={trackRatingAverage.toFixed(1)} />
                    ) : (
                      <span className="track-rating-empty" aria-hidden="true">—</span>
                    )}
                    <small>{trackRatingCount ? `${trackRatingCount} ${trackRatingCount === 1 ? 'nota' : 'notas'}` : 'sem notas'}</small>
                  </div>
                </div>

              </div>
            );
          })}
          {!tracks.length && <p className="explore-empty-state">Nenhuma faixa cadastrada neste lançamento.</p>}
        </div>
      </section>

      {selectedLyricsTrack && (
        <div
          className="lyrics-viewer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpenLyricsTrackId(null);
          }}
        >
          <section className="lyrics-viewer" role="dialog" aria-modal="true" aria-labelledby="lyrics-viewer-title" style={{ "--release-accent": release?.accent_color || release?.artist_accent_color || "#31b6c5", }}>
            <button type="button" className="lyrics-viewer-close" onClick={() => setOpenLyricsTrackId(null)} aria-label="Fechar visualização da letra" autoFocus>
              <span aria-hidden="true">×</span>
            </button>

            <aside className="lyrics-viewer-aside">
              <img src={release.cover_url || getReleaseFallbackImage(release)} onError={(event) => handleImageError(event, getReleaseFallbackImage(release))} alt={`Capa de ${release.title}`} />
              <div className="lyrics-viewer-track-info">
                <p className="lyrics-viewer-eyebrow">FAIXA {selectedLyricsTrack.track_number} · {selectedLyricsTrack.duration}</p>
                <h2>{selectedLyricsTrack.title}</h2>
                <Link to={`/artists/${release.artist_id}`} onClick={() => setOpenLyricsTrackId(null)}>
                  {release.artist_name}
                </Link>
                {(selectedLyricsTrack.featured_artists || []).length > 0 && (
                  <span className="lyrics-viewer-featured-artists">
                    feat. {(selectedLyricsTrack.featured_artists || []).map((artist, index) => (
                      <span key={artist.id}>
                        {index > 0 ? ', ' : ''}
                        <Link to={`/artists/${artist.id}`} onClick={() => setOpenLyricsTrackId(null)}>
                          {artist.name}
                        </Link>
                      </span>
                    ))}
                  </span>
                )}
                <span>{release.title}</span>
              </div>
              {selectedLyricsTrack.youtube_url && (
                getYoutubeVideoId(selectedLyricsTrack.youtube_url) ? (
                  <button type="button" className="lyrics-viewer-listen" onClick={() => playTrack(selectedLyricsTrack)}>
                    Assistir clipe <span aria-hidden="true">↗</span>
                  </button>
                ) : (
                  <a className="lyrics-viewer-listen" href={selectedLyricsTrack.youtube_url} target="_blank" rel="noreferrer">
                    Abrir link <span aria-hidden="true">↗</span>
                  </a>
                )
              )}
            </aside>

            <div className="lyrics-viewer-content">
              <header className="lyrics-viewer-header">
                <div>
                  <p className="lyrics-viewer-eyebrow">LETRA DA MÚSICA</p>
                  <h1 id="lyrics-viewer-title">{selectedLyricsTrack.title}</h1>
                </div>
                <div className="lyrics-viewer-modes" role="group" aria-label="Exibição da letra">
                  <button
                    type="button"
                    className={lyricsDisplayMode === 'lyrics' ? 'is-active' : ''}
                    aria-pressed={lyricsDisplayMode === 'lyrics'}
                    disabled={!selectedLyricsTrack.lyrics}
                    onClick={() => setLyricsDisplayMode('lyrics')}
                  >
                    Letra
                  </button>
                  <button
                    type="button"
                    className={lyricsDisplayMode === 'translation' ? 'is-active' : ''}
                    aria-pressed={lyricsDisplayMode === 'translation'}
                    disabled={!selectedLyricsTrack.translation}
                    onClick={() => setLyricsDisplayMode('translation')}
                  >
                    Tradução
                  </button>
                  <button
                    type="button"
                    className={lyricsDisplayMode === 'both' ? 'is-active' : ''}
                    aria-pressed={lyricsDisplayMode === 'both'}
                    disabled={!selectedLyricsTrack.lyrics || !selectedLyricsTrack.translation}
                    onClick={() => setLyricsDisplayMode('both')}
                  >
                    Ambas
                  </button>
                </div>
              </header>

              <div className={`lyrics-viewer-scroll mode-${lyricsDisplayMode}`}>
                {(lyricsDisplayMode === 'lyrics' || lyricsDisplayMode === 'both') && (
                  <section className="lyrics-column">
                    {lyricsDisplayMode === 'both' && <h3>Letra original</h3>}
                    <p>{selectedLyricsTrack.lyrics || 'A letra original ainda não foi cadastrada.'}</p>
                  </section>
                )}
                {(lyricsDisplayMode === 'translation' || lyricsDisplayMode === 'both') && (
                  <section className="lyrics-column">
                    {lyricsDisplayMode === 'both' && <h3>Tradução</h3>}
                    <p>{selectedLyricsTrack.translation || 'A tradução ainda não foi cadastrada.'}</p>
                  </section>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {isReviewModalOpen && canWrite && (
        <div className="modal-backdrop review-backdrop" onClick={() => !isSubmittingReview && setIsReviewModalOpen(false)}>
          <div
            className="review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="review-modal-header">
              <div>
                <p className="eyebrow">Sua opinião importa</p>
                <h2 id="review-modal-title">Avaliar lançamento</h2>
              </div>
              <button
                type="button"
                className="close-btn review-close-btn"
                aria-label="Fechar avaliação"
                disabled={isSubmittingReview || isUploadingReviewGif}
                onClick={() => setIsReviewModalOpen(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={submitReview} className="review-form">
              <div className="review-album-summary">
                <img
                  src={release.cover_url || 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=800&q=80'}
                  alt=""
                />
                <div>
                  <span>{release.release_type}</span>
                  <strong>{release.title}</strong>
                  <small>{release.artist_name}</small>
                </div>
              </div>

              <section className="review-rating-section" aria-labelledby="review-rating-label">
                <div className="review-rating-heading">
                  <div>
                    <h3 id="review-rating-label">Que nota você daria?</h3>
                    <p>Arraste para escolher uma nota de 0 a 10</p>
                  </div>
                  <div className="review-score" aria-live="polite">
                    <strong>{rating}</strong>
                    <span>/10</span>
                  </div>
                </div>
                <input
                  className="review-rating-slider"
                  type="range"
                  min="0"
                  max="10"
                  step="1"
                  value={rating}
                  aria-label={`Nota: ${rating} de 10`}
                  onChange={(e) => setRating(Number(e.target.value))}
                />
                <div className="review-rating-scale" aria-hidden="true">
                  <span>Não gostei</span>
                  <span>Adorei</span>
                </div>
              </section>

              {tracks.length > 0 && (
                <details className="review-track-ratings">
                  <summary>
                    Avaliar faixas <span>opcional</span>
                  </summary>
                  <div className="review-track-rating-list">
                    {tracks.map((track) => {
                      const trackRating = trackRatings[String(track.id)] ?? '';
                      const sliderRating = trackRating === '' ? 5 : Number(trackRating);
                      return (
                        <div className="review-track-rating-row" key={track.id}>
                          <span>
                            <small>Faixa {track.track_number} · {trackRating === '' ? 'opcional' : `${trackRating}/10`}</small>
                            <strong>{track.title}</strong>
                          </span>
                          <div className="review-track-rating-controls">
                            <input
                              className="review-rating-slider"
                              type="range"
                              min="0"
                              max="10"
                              step="0.1"
                              value={sliderRating}
                              aria-label={`Ajustar nota de ${track.title}`}
                              aria-valuetext={trackRating === '' ? 'Sem nota selecionada' : `${trackRating} de 10`}
                              onChange={(event) => updateTrackRating(track.id, event.target.value)}
                              disabled={isSubmittingReview || isUploadingReviewGif}
                            />
                            <label className="review-track-rating-entry">
                              <input
                                type="number"
                                min="0"
                                max="10"
                                step="0.1"
                                inputMode="decimal"
                                value={trackRating}
                                placeholder="—"
                                aria-label={`Digitar nota opcional para ${track.title}`}
                                onChange={(event) => updateTrackRating(track.id, event.target.value)}
                                disabled={isSubmittingReview || isUploadingReviewGif}
                              />
                              <span>/10</span>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}

              <label className="review-text-label" htmlFor="review-text">
                <span>Conte o que achou <small>opcional</small></span>
                <textarea
                  id="review-text"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="O que mais chamou sua atenção neste lançamento?"
                  rows="5"
                  maxLength={300}
                  disabled={isSubmittingReview || isUploadingReviewGif}
                />
                <small className="review-character-count" aria-live="polite">
                  {reviewText.length}/300 caracteres
                </small>
              </label>

              <div className="review-gif-picker">
                <label htmlFor="review-gif-upload">
                  <span aria-hidden="true">▧</span>
                  {isUploadingReviewGif ? 'Enviando GIF…' : reviewGifUrl ? 'Trocar GIF' : 'Adicionar GIF'}
                </label>
                <input
                  id="review-gif-upload"
                  type="file"
                  accept="image/gif,.gif"
                  onChange={uploadReviewGif}
                  disabled={isSubmittingReview || isUploadingReviewGif}
                />
                {reviewGifUrl && (
                  <div className="review-gif-preview">
                    <ReviewGif src={reviewGifUrl} />
                    <button type="button" className="ghost-btn compact-btn" onClick={() => setReviewGifUrl('')}>
                      Remover GIF
                    </button>
                  </div>
                )}
              </div>

              {message && <p className="review-error" role="alert">{message}</p>}

              <div className="review-modal-actions">
                <button
                  className="secondary-btn"
                  type="button"
                  disabled={isSubmittingReview || isUploadingReviewGif}
                  onClick={() => setIsReviewModalOpen(false)}
                >
                  Cancelar
                </button>
                <button className="primary-btn" type="submit" disabled={isSubmittingReview || isUploadingReviewGif}>
                  {isSubmittingReview ? 'Publicando...' : isUploadingReviewGif ? 'Enviando GIF…' : 'Publicar avaliação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <section className="subsection">
        <div className="section-heading-row">
          <h3>Notas sociais</h3>
          <span>{reviews.length} resenhas</span>
        </div>
        <div className="feed-list">
          {reviews.map((review) => (
            <div key={review.id} className="review-feed-item glass-panel">
              <div className="review-head">
                <Link to={`/profile/${review.user_id}`} className="mini-user review-author-link">
                  <img src={review.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt={review.username} />
                  <div>
                    <strong>{review.username}</strong>
                    <time dateTime={getDateTimeAttribute(review.created_at)}>{formatDateTime(review.created_at)}</time>
                  </div>
                </Link>
                <RatingBadge value={review.rating} />
              </div>
              <p>{review.review_text}</p>
              {review.gif_url && <ReviewGif src={review.gif_url} />}
              <div className="review-actions">
                <ReviewLikeButton
                  review={review}
                  user={user}
                  onChange={(liked, likeCount) => handleReviewLikeChange(review.id, liked, likeCount)}
                />
                <ReviewComments review={review} user={user} />
                <ReviewExtraActions>
                  <ShareReviewButton
                    review={{
                      ...review,
                      release_title: release.title,
                      release_cover: releaseCoverUrl,
                      artist_name: release.artist_name,
                      accent_color: release.accent_color,
                      artist_accent_color: release.artist_accent_color,
                    }}
                    user={user}
                  />
                  <ReviewOwnerActions
                    review={review}
                    user={user}
                    onUpdated={handleReviewUpdated}
                    onDeleted={handleReviewDeleted}
                  />
                </ReviewExtraActions>
              </div>
            </div>
          ))}
          {!reviews.length && <p className="explore-empty-state">Ainda não há resenhas para este lançamento.</p>}
        </div>
      </section>
    </div>
  );
}

function PlaylistPage() {
  const { playlistId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [playlistData, setPlaylistData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [trackQuery, setTrackQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [collaboratorQuery, setCollaboratorQuery] = useState('');
  const [collaboratorResults, setCollaboratorResults] = useState([]);
  const [isLoadingCollaborators, setIsLoadingCollaborators] = useState(false);
  const [isInvitingCollaborator, setIsInvitingCollaborator] = useState(false);
  const [removingCollaboratorId, setRemovingCollaboratorId] = useState(null);
  const [collaboratorMessage, setCollaboratorMessage] = useState('');
  const [form, setForm] = useState({ name: '', description: '', cover_url: '', is_public: true });

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');
    api.get(`/playlists/${playlistId}`)
      .then(({ data }) => {
        if (!active) return;
        setPlaylistData(data);
        setForm({
          name: data.playlist.name || '',
          description: data.playlist.description || '',
          cover_url: data.playlist.cover_url || '',
          is_public: Boolean(Number(data.playlist.is_public)),
        });
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.error || 'Não foi possível carregar esta playlist.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [playlistId]);

  const isOwner = Boolean(user && playlistData && Number(user.id) === Number(playlistData.playlist.user_id));
  const canManagePlaylist = isOwner && isAccountApproved(user);
  const canEditTracks = Boolean(
    user
    && isAccountApproved(user)
    && playlistData?.permissions?.can_edit_tracks
  );

  useEffect(() => {
    const query = collaboratorQuery.trim();
    if (!canManagePlaylist || query.length < 2) {
      setCollaboratorResults([]);
      setIsLoadingCollaborators(false);
      return undefined;
    }
    let active = true;
    setIsLoadingCollaborators(true);
    const timer = window.setTimeout(() => {
      api.get('/users', { params: { q: query } })
        .then((response) => {
          if (!active) return;
          const existingIds = new Set((playlistData?.collaborators || []).map((person) => Number(person.user_id)));
          setCollaboratorResults((response.data || []).filter((person) => (
            Number(person.id) !== Number(user?.id) && !existingIds.has(Number(person.id))
          )));
        })
        .catch(() => {
          if (active) setCollaboratorResults([]);
        })
        .finally(() => {
          if (active) setIsLoadingCollaborators(false);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [collaboratorQuery, canManagePlaylist, playlistData?.collaborators, user?.id]);

  const reloadPlaylist = async () => {
    const response = await api.get(`/playlists/${playlistId}`);
    setPlaylistData(response.data);
    setForm({
      name: response.data.playlist.name || '',
      description: response.data.playlist.description || '',
      cover_url: response.data.playlist.cover_url || '',
    });
  };

  const savePlaylist = async (event) => {
    event.preventDefault();
    setActionError('');
    setIsSaving(true);
    try {
      await api.put(`/playlists/${playlistId}`, form);
      setIsEditing(false);
      await reloadPlaylist();
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Não foi possível salvar as alterações.');
    } finally {
      setIsSaving(false);
    }
  };

  const inviteCollaborator = async (person) => {
    setIsInvitingCollaborator(true);
    setActionError('');
    setCollaboratorMessage('');
    try {
      await api.post(`/playlists/${playlistId}/collaborators`, { user_id: person.id });
      setCollaboratorQuery('');
      setCollaboratorResults([]);
      setCollaboratorMessage(`Convite enviado para @${person.username}.`);
      await reloadPlaylist();
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Não foi possível enviar o convite.');
    } finally {
      setIsInvitingCollaborator(false);
    }
  };

  const removeCollaborator = async (person) => {
    const isPending = String(person.status).toUpperCase() === 'PENDING';
    const confirmation = isPending
      ? `Cancelar o convite enviado para @${person.username}?`
      : `Remover @${person.username} desta playlist? A pessoa perderá o acesso de colaborador.`;
    if (!window.confirm(confirmation)) return;

    setActionError('');
    setCollaboratorMessage('');
    setRemovingCollaboratorId(Number(person.user_id));
    try {
      await api.delete(`/playlists/${playlistId}/collaborators/${person.user_id}`);
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Não foi possível remover esta pessoa da playlist.');
      setRemovingCollaboratorId(null);
      return;
    }
    setRemovingCollaboratorId(null);
    setCollaboratorMessage(isPending
      ? `Convite para @${person.username} cancelado.`
      : `@${person.username} foi removido da playlist.`);
    try {
      await reloadPlaylist();
    } catch {
      setActionError('A pessoa foi removida, mas não foi possível atualizar a playlist. Recarregue a página.');
    }
  };

  const deletePlaylist = async () => {
    if (!window.confirm(`Excluir a playlist "${playlistData.playlist.name}"? Esta ação não pode ser desfeita.`)) return;
    setActionError('');
    try {
      await api.delete(`/playlists/${playlistId}`);
      navigate(`/profile/${playlistData.playlist.user_id}`, { replace: true });
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Não foi possível excluir a playlist.');
    }
  };

  const removeTrack = async (trackId) => {
    setActionError('');
    try {
      await api.delete(`/playlists/${playlistId}/tracks/${trackId}`);
      await reloadPlaylist();
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Não foi possível remover a música.');
    }
  };

  const moveTrack = async (index, direction) => {
    if (isReordering) return;
    const tracks = [...playlistData.tracks];
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= tracks.length) return;
    [tracks[index], tracks[nextIndex]] = [tracks[nextIndex], tracks[index]];
    setActionError('');
    setIsReordering(true);
    setPlaylistData((current) => ({ ...current, tracks }));
    try {
      await api.put(`/playlists/${playlistId}/tracks/order`, {
        track_ids: tracks.map((track) => track.track_id),
      });
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Não foi possível reordenar as músicas.');
      try {
        await reloadPlaylist();
      } catch {
        // Mantém a mensagem original se a tentativa de recarregar também falhar.
      }
    } finally {
      setIsReordering(false);
    }
  };

  if (isLoading) {
    return <div className="playlist-page-loading glass-panel" role="status">Carregando playlist…</div>;
  }
  if (error || !playlistData) {
    return (
      <section className="profile-empty-state glass-panel">
        <span aria-hidden="true">♫</span>
        <h1>Playlist indisponível</h1>
        <p>{error || 'Esta playlist não existe ou não está mais disponível.'}</p>
        <Link to="/explore" className="secondary-btn">Explorar música</Link>
      </section>
    );
  }

  const { playlist, tracks } = playlistData;
  const playlistCover = playlist.cover_url || tracks[0]?.release_cover || imagePlaceholder;
  const normalizedTrackQuery = normalizeGenre(trackQuery);
  const visibleTracks = tracks
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => (
      !normalizedTrackQuery
      || normalizeGenre(`${track.track_title} ${track.artist_name} ${track.release_title}`).includes(normalizedTrackQuery)
    ));
  const playlistCollaborators = (playlistData.collaborators || []).filter((person) => (
    Number(person.user_id) !== Number(playlist.user_id)
  ));
  const acceptedCollaborators = playlistCollaborators.filter((person) => person.status === 'ACCEPTED');
  const pendingCollaborators = playlistCollaborators.filter((person) => person.status === 'PENDING');

  return (
    <div className="content-stack playlist-page">
      <section className="playlist-hero glass-panel">
        <img
          className="playlist-hero-cover"
          src={playlistCover}
          onError={(event) => handleImageError(event, imagePlaceholder)}
          alt={`Capa da playlist ${playlist.name}`}
        />
        <div className="playlist-hero-copy">
          <p className="eyebrow">PLAYLIST</p>
          <h1>{playlist.name}</h1>
          <Link to={`/profile/${playlist.user_id}`} className="playlist-owner-link">
            {playlist.full_name || playlist.username}
          </Link>
          <p>{playlist.description || 'Uma seleção pessoal de músicas.'}</p>
          <span className="playlist-visibility-badge">{Number(playlist.is_public) ? '🌐 Pública' : '🔒 Privada'} · {tracks.length} {tracks.length === 1 ? 'música' : 'músicas'}</span>
        </div>
        {canManagePlaylist && (
          <div className="playlist-hero-actions">
            <button type="button" className="secondary-btn" onClick={() => setIsEditing((value) => !value)}>
              {isEditing ? 'Cancelar edição' : 'Editar playlist'}
            </button>
            <button type="button" className="danger-btn compact-btn" onClick={deletePlaylist}>
              Excluir
            </button>
          </div>
        )}
      </section>

      {actionError && <p className="playlist-form-error" role="alert">{actionError}</p>}

      {(canManagePlaylist || playlistCollaborators.length > 0) && (
        <section className="playlist-collaboration-panel glass-panel">
          <div className="playlist-collaboration-heading">
            <div>
              <p className="eyebrow">Sala compartilhada</p>
              <h2>Quem monta essa playlist</h2>
            </div>
            <span>{acceptedCollaborators.length + 1} participante{acceptedCollaborators.length === 0 ? '' : 's'}</span>
          </div>
          <div className="playlist-collaborator-list">
            <Link to={`/profile/${playlist.user_id}`} className="playlist-collaborator-card is-owner">
              <img src={playlist.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
              <span>
                <strong>{playlist.full_name || playlist.username}</strong>
                <small>Dono da playlist</small>
              </span>
            </Link>
            {acceptedCollaborators.map((person) => (
              <div key={person.id} className="playlist-collaborator-entry">
                <Link to={`/profile/${person.user_id}`} className="playlist-collaborator-card">
                  <img src={person.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                  <span>
                    <strong>{person.full_name || person.username}</strong>
                    <small>Colaborador</small>
                  </span>
                </Link>
                {canManagePlaylist && (
                  <button
                    type="button"
                    className="playlist-collaborator-remove"
                    onClick={() => void removeCollaborator(person)}
                    disabled={removingCollaboratorId === Number(person.user_id)}
                    aria-label={`Remover @${person.username} da playlist`}
                    title={`Remover @${person.username} da playlist`}
                  >
                    {removingCollaboratorId === Number(person.user_id) ? '…' : '×'}
                  </button>
                )}
              </div>
            ))}
          </div>
          {canManagePlaylist && pendingCollaborators.length > 0 && (
            <div className="playlist-pending-invites">
              <span>Convites pendentes</span>
              <div>
                {pendingCollaborators.map((person) => (
                  <span className="playlist-pending-invite" key={person.id}>
                    <small>@{person.username}</small>
                    <button
                      type="button"
                      onClick={() => void removeCollaborator(person)}
                      disabled={removingCollaboratorId === Number(person.user_id)}
                      aria-label={`Cancelar convite para @${person.username}`}
                      title={`Cancelar convite para @${person.username}`}
                    >
                      {removingCollaboratorId === Number(person.user_id) ? '…' : '×'}
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
          {canManagePlaylist && (
            <div className="playlist-invite-picker playlist-add-collaborator">
              <div className="playlist-invite-heading">
                <div>
                  <strong>Adicionar colaborador</strong>
                  <span>Convide alguém mesmo depois de criar a playlist.</span>
                </div>
              </div>
              <input
                type="search"
                value={collaboratorQuery}
                onChange={(event) => {
                  setCollaboratorQuery(event.target.value);
                  setCollaboratorMessage('');
                }}
                placeholder="Pesquisar por nome ou @usuário"
                aria-label="Pesquisar colaborador"
                disabled={isInvitingCollaborator}
              />
              {(isLoadingCollaborators || collaboratorResults.length > 0) && (
                <div className="playlist-invite-results">
                  {isLoadingCollaborators ? (
                    <p>Buscando pessoas…</p>
                  ) : collaboratorResults.length ? collaboratorResults.map((person) => (
                    <button key={person.id} type="button" className="playlist-invite-result" onClick={() => void inviteCollaborator(person)} disabled={isInvitingCollaborator}>
                      <img src={person.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                      <span>
                        <strong>{person.full_name || person.username}</strong>
                        <small>@{person.username}</small>
                      </span>
                      <b aria-hidden="true">+</b>
                    </button>
                  )) : <p>Nenhuma pessoa disponível para convidar.</p>}
                </div>
              )}
              {collaboratorQuery.trim().length === 1 && <small className="playlist-invite-hint">Digite pelo menos 2 caracteres para pesquisar.</small>}
              {collaboratorMessage && <small className="playlist-invite-success" role="status">{collaboratorMessage}</small>}
            </div>
          )}
        </section>
      )}

      {isEditing && canManagePlaylist && (
        <form className="playlist-edit-form glass-panel" onSubmit={savePlaylist}>
          <label className="auth-field">Nome da playlist
            <input
              value={form.name}
              maxLength={191}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              required
            />
          </label>
          <label className="auth-field">Descrição
            <textarea
              value={form.description}
              maxLength={2000}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              rows={3}
            />
          </label>
          <label className="auth-field">URL da capa (opcional)
            <input
              type="url"
              value={form.cover_url}
              maxLength={512}
              onChange={(event) => setForm((current) => ({ ...current, cover_url: event.target.value }))}
              placeholder="https://..."
            />
          </label>
          <label className="playlist-visibility-toggle">
            <input type="checkbox" checked={form.is_public} onChange={(event) => setForm((current) => ({ ...current, is_public: event.target.checked }))} disabled={isSaving} />
            <span><strong>Playlist pública</strong><small>{form.is_public ? 'Todos podem ver' : 'Só você e colaboradores podem ver'}</small></span>
          </label>
          <button type="submit" className="primary-btn" disabled={isSaving}>
            {isSaving ? 'Salvando…' : 'Salvar alterações'}
          </button>
        </form>
      )}

      <section className="playlist-track-section">
        <div className="section-heading-row">
          <h2>Músicas</h2>
          <span>{visibleTracks.length} de {tracks.length} faixas</span>
        </div>
        {tracks.length > 0 && (
          <div className="listing-filters playlist-track-filters">
            <input
              type="search"
              value={trackQuery}
              onChange={(event) => setTrackQuery(event.target.value)}
              placeholder="Buscar por faixa, artista ou álbum"
              aria-label="Buscar músicas da playlist"
            />
          </div>
        )}
        {canEditTracks && trackQuery.trim() && <p className="image-drop-hint">Limpe a busca para alterar a ordem das faixas.</p>}
        {visibleTracks.length ? (
          <ol className="playlist-track-list">
            {visibleTracks.map(({ track, index }) => (
              <li className="playlist-track-row glass-panel" key={`${track.track_id}-${index}`}>
                <span className="playlist-track-position">{String(index + 1).padStart(2, '0')}</span>
                <img
                  src={track.release_cover || imagePlaceholder}
                  onError={(event) => handleImageError(event, imagePlaceholder)}
                  alt=""
                />
                <div className="playlist-track-copy">
                  <Link to={`/releases/${track.release_id}`} className="playlist-track-title">{track.track_title}</Link>
                  <span>{track.artist_name} · {track.release_title}</span>
                </div>
                {track.youtube_url && (
                  <a href={track.youtube_url} target="_blank" rel="noreferrer" className="track-link-btn">Ouvir</a>
                )}
                <span className="playlist-track-duration">{track.duration || '—'}</span>
                {canEditTracks && (
                  <div className="playlist-track-owner-actions">
                    <button type="button" onClick={() => moveTrack(index, -1)} disabled={index === 0 || Boolean(trackQuery.trim()) || isReordering} aria-label={`Mover ${track.track_title} para cima`}>↑</button>
                    <button type="button" onClick={() => moveTrack(index, 1)} disabled={index === tracks.length - 1 || Boolean(trackQuery.trim()) || isReordering} aria-label={`Mover ${track.track_title} para baixo`}>↓</button>
                    <button type="button" onClick={() => removeTrack(track.track_id)} aria-label={`Remover ${track.track_title} da playlist`}>×</button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        ) : tracks.length > 0 ? (
          <p className="explore-empty-state">Nenhuma faixa corresponde à busca.</p>
        ) : (
          <div className="profile-empty-state glass-panel">
            <span aria-hidden="true">♫</span>
            <h3>Esta playlist ainda está vazia</h3>
            <p>{canEditTracks ? 'Abra um álbum ou EP e adicione músicas usando o botão “Playlist”.' : 'O proprietário ainda não adicionou músicas.'}</p>
            <Link to="/explore" className="secondary-btn">Explorar lançamentos</Link>
          </div>
        )}
      </section>
    </div>
  );
}

function ProfilePage() {
  const { userId } = useParams();
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [profileSearchParams] = useSearchParams();
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [profileImageUploads, setProfileImageUploads] = useState(0);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [accountSettingsError, setAccountSettingsError] = useState('');
  const [accountSettingsNotice, setAccountSettingsNotice] = useState('');
  const [isSavingAccountSettings, setIsSavingAccountSettings] = useState(false);
  const [favoriteTrackQuery, setFavoriteTrackQuery] = useState('');
  const [favoriteTrackResults, setFavoriteTrackResults] = useState([]);
  const [selectedFavoriteTrack, setSelectedFavoriteTrack] = useState(null);
  const [activeFavoriteTrackId, setActiveFavoriteTrackId] = useState(null);
  const [isSearchingFavoriteTracks, setIsSearchingFavoriteTracks] = useState(false);
  const [favoriteTrackSearchError, setFavoriteTrackSearchError] = useState('');
  const [activeTab, setActiveTab] = useState(() => (
    profileSearchParams.get('tab') === 'playlists' ? 'playlists' : 'overview'
  ));
  const [form, setForm] = useState({ username: '', full_name: '', bio: '', avatar_url: '', banner_url: '', favorite_track_id: '' });
  const [accountForm, setAccountForm] = useState({
    email: user?.email || '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [playlistName, setPlaylistName] = useState('');
  const [playlistDescription, setPlaylistDescription] = useState('');
  const [playlistCoverUrl, setPlaylistCoverUrl] = useState('');
  const [playlistIsPublic, setPlaylistIsPublic] = useState(true);
  const [playlistError, setPlaylistError] = useState('');
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [showPlaylistCreator, setShowPlaylistCreator] = useState(false);
  const [playlistInviteQuery, setPlaylistInviteQuery] = useState('');
  const [playlistInviteResults, setPlaylistInviteResults] = useState([]);
  const [playlistInviteSearchError, setPlaylistInviteSearchError] = useState('');
  const [playlistInviteUsers, setPlaylistInviteUsers] = useState([]);
  const [isLoadingPlaylistInvites, setIsLoadingPlaylistInvites] = useState(false);
  const [socialListMode, setSocialListMode] = useState('');
  const [socialUsers, setSocialUsers] = useState([]);
  const [socialListQuery, setSocialListQuery] = useState('');
  const [socialListError, setSocialListError] = useState('');
  const [isLoadingSocialUsers, setIsLoadingSocialUsers] = useState(false);
  const [profileReviewQuery, setProfileReviewQuery] = useState('');
  const [profileReviewRatingFilter, setProfileReviewRatingFilter] = useState('all');
  const [profilePlaylistQuery, setProfilePlaylistQuery] = useState('');
  const [favoriteQuery, setFavoriteQuery] = useState('');

  const loadProfile = async () => {
    const target = userId || user?.id;
    if (!target) return;
    const res = await api.get(`/profile/${target}`);
    setProfile(res.data);
    setForm({
      username: res.data.user.username,
      full_name: res.data.user.full_name,
      bio: res.data.user.bio || '',
      avatar_url: res.data.user.avatar_url || '',
      banner_url: res.data.user.banner_url || '',
      favorite_track_id: res.data.user.favorite_track?.id ? String(res.data.user.favorite_track.id) : '',
    });
    setSelectedFavoriteTrack(res.data.user.favorite_track || null);
    setActiveFavoriteTrackId(null);
  };

  useEffect(() => {
    loadProfile();
  }, [userId, user]);

  useEffect(() => {
    setAccountForm((current) => ({ ...current, email: user?.email || '' }));
  }, [user?.email]);

  useEffect(() => {
    const query = favoriteTrackQuery.trim();
    if (!isEditing || query.length < 2) {
      setFavoriteTrackResults([]);
      setIsSearchingFavoriteTracks(false);
      setFavoriteTrackSearchError('');
      return undefined;
    }

    let active = true;
    setIsSearchingFavoriteTracks(true);
    setFavoriteTrackSearchError('');
    const timer = window.setTimeout(() => {
      api.get('/tracks/search', { params: { q: query } })
        .then((response) => {
          if (active) setFavoriteTrackResults(response.data || []);
        })
        .catch((error) => {
          if (active) {
            setFavoriteTrackResults([]);
            setFavoriteTrackSearchError(error.response?.data?.error || 'Não foi possível buscar músicas no catálogo.');
          }
        })
        .finally(() => {
          if (active) setIsSearchingFavoriteTracks(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [favoriteTrackQuery, isEditing]);

  useEffect(() => {
    if (profileSearchParams.get('tab') === 'playlists') setActiveTab('playlists');
  }, [profileSearchParams]);

  useEffect(() => {
    const query = playlistInviteQuery.trim();
    const canSearchPeople = Boolean(profile && user && Number(user.id) === Number(profile.user.id) && isAccountApproved(user));
    if (!canSearchPeople || !showPlaylistCreator) {
      setPlaylistInviteResults([]);
      setIsLoadingPlaylistInvites(false);
      setPlaylistInviteSearchError('');
      return undefined;
    }

    let active = true;
    setPlaylistInviteResults([]);
    setIsLoadingPlaylistInvites(true);
    setPlaylistInviteSearchError('');
    const timer = window.setTimeout(() => {
      const request = query.length >= 2
        ? api.get('/users', { params: { q: query } })
        : api.get(`/users/${user.id}/following`);
      request
        .then((response) => {
          if (active) setPlaylistInviteResults(response.data || []);
        })
        .catch((error) => {
          if (active) {
            setPlaylistInviteResults([]);
            setPlaylistInviteSearchError(error.response?.data?.error || 'Não foi possível carregar sugestões de pessoas.');
          }
        })
        .finally(() => {
          if (active) setIsLoadingPlaylistInvites(false);
        });
    }, query.length >= 2 ? 220 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [playlistInviteQuery, profile?.user?.id, showPlaylistCreator, user?.id]);

  const saveProfile = async () => {
    setProfileSaveError('');
    setIsSavingProfile(true);
    try {
      await api.put('/users/me', form);
      await loadProfile();
      setIsEditing(false);
    } catch (error) {
      setProfileSaveError(error.response?.data?.error || 'Não foi possível salvar as alterações do perfil.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const saveAccountSettings = async (event) => {
    event.preventDefault();
    setAccountSettingsError('');
    setAccountSettingsNotice('');
    setIsSavingAccountSettings(true);
    try {
      const response = await api.put('/users/me/account', accountForm);
      updateUser({ email: response.data.user.email });
      setAccountForm({
        email: response.data.user.email,
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
      setAccountSettingsNotice('Dados de login atualizados.');
    } catch (error) {
      setAccountSettingsError(error.response?.data?.error || 'Não foi possível atualizar os dados de login.');
    } finally {
      setIsSavingAccountSettings(false);
    }
  };

  const createPlaylist = async () => {
    const name = playlistName.trim();
    if (!name) {
      setPlaylistError('Dê um nome para sua playlist.');
      return;
    }

    setPlaylistError('');
    setIsCreatingPlaylist(true);
    try {
      const response = await api.post('/playlists', {
        name,
        description: playlistDescription.trim(),
        cover_url: playlistCoverUrl.trim(),
        is_public: playlistIsPublic,
        invite_user_ids: playlistInviteUsers.map((person) => person.id),
      });
      setPlaylistName('');
      setPlaylistDescription('');
      setPlaylistCoverUrl('');
      setPlaylistIsPublic(true);
      setPlaylistInviteQuery('');
      setPlaylistInviteResults([]);
      setPlaylistInviteSearchError('');
      setPlaylistInviteUsers([]);
      setShowPlaylistCreator(false);
      await loadProfile();
      navigate(`/playlists/${response.data.playlistId}`);
    } catch (error) {
      setPlaylistError(error.response?.data?.error || 'Não foi possível criar a playlist. Tente novamente.');
    } finally {
      setIsCreatingPlaylist(false);
    }
  };

  const addPlaylistInvite = (person) => {
    setPlaylistInviteUsers((current) => (
      current.some((selected) => Number(selected.id) === Number(person.id))
        ? current
        : [...current, person]
    ));
    setPlaylistInviteQuery('');
    setPlaylistInviteResults([]);
  };

  const removePlaylistInvite = (personId) => {
    setPlaylistInviteUsers((current) => current.filter((person) => Number(person.id) !== Number(personId)));
  };

  const toggleSocialList = async (mode) => {
    if (socialListMode === mode) {
      setSocialListMode('');
      return;
    }

    setSocialListMode(mode);
    setSocialUsers([]);
    setSocialListQuery('');
    setSocialListError('');
    setIsLoadingSocialUsers(true);
    try {
      const response = await api.get(`/users/${userId || user?.id}/${mode}`);
      setSocialUsers(response.data || []);
    } catch (error) {
      setSocialListError(error.response?.data?.error || 'Não foi possível carregar esta lista.');
    } finally {
      setIsLoadingSocialUsers(false);
    }
  };

  const handleProfileFollowChange = (isFollowing) => {
    setProfile((current) => current ? ({
      ...current,
      social: {
        ...current.social,
        followers: Math.max(0, Number(current.social?.followers || 0) + (isFollowing ? 1 : -1)),
        is_following: isFollowing,
      },
    }) : current);
  };

  const handleReviewUpdated = (updatedReview) => {
    setProfile((current) => current ? ({
      ...current,
      reviews: current.reviews.map((review) => (
        String(review.id) === String(updatedReview.id) ? updatedReview : review
      )),
    }) : current);
  };

  const handleReviewDeleted = (reviewId) => {
    setProfile((current) => current ? ({
      ...current,
      reviews: current.reviews.filter((review) => String(review.id) !== String(reviewId)),
    }) : current);
  };

  if (!profile) return <div className="loading-panel">Carregando perfil…</div>;

  const isOwner = Number(user?.id) === Number(profile.user.id);
  const canManageProfile = isOwner && isAccountApproved(user);
  const favoriteTrack = profile.user.favorite_track;
  const favoriteTrackVideoId = getYoutubeVideoId(favoriteTrack?.youtube_url || '');
  const isFavoriteTrackPlaying = Boolean(favoriteTrackVideoId)
    && String(activeFavoriteTrackId) === String(favoriteTrack?.id);
  const profileBannerUrl = profile.user.banner_url || 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1200&q=80';
  const normalizedSocialListQuery = normalizeGenre(socialListQuery);
  const visibleSocialUsers = socialUsers.filter((person) => (
    normalizeGenre(`${person.full_name} ${person.username}`).includes(normalizedSocialListQuery)
  ));
  const normalizedProfileReviewQuery = normalizeGenre(profileReviewQuery);
  const visibleProfileReviews = profile.reviews.filter((review) => (
    (!normalizedProfileReviewQuery || normalizeGenre(
      `${review.release_title} ${review.artist_name} ${review.review_text} ${(review.track_ratings || []).map((item) => item.title).join(' ')}`
    ).includes(normalizedProfileReviewQuery))
    && (profileReviewRatingFilter === 'all' || Number(review.rating || 0) >= Number(profileReviewRatingFilter))
  ));
  const normalizedProfilePlaylistQuery = normalizeGenre(profilePlaylistQuery);
  const visibleProfilePlaylists = profile.playlists.filter((playlist) => (
    !normalizedProfilePlaylistQuery
    || normalizeGenre(`${playlist.name} ${playlist.description}`).includes(normalizedProfilePlaylistQuery)
  ));
  const normalizedFavoriteQuery = normalizeGenre(favoriteQuery);
  const visibleFavorites = profile.favorites.filter((favorite) => (
    !normalizedFavoriteQuery
    || normalizeGenre(`${favorite.track_title} ${favorite.release_title} ${favorite.artist_name}`).includes(normalizedFavoriteQuery)
  ));
  const getRelationshipLabel = (person) => {
    if ((person.is_following || person.followed_by_user) && person.is_follower) return 'Amigos';
    if (person.is_following || person.followed_by_user) return 'Você segue';
    if (person.is_follower) return 'Segue você';
    return 'Na comunidade';
  };
  const visiblePlaylistInviteResults = playlistInviteResults.filter((person) => (
    !playlistInviteUsers.some((selected) => Number(selected.id) === Number(person.id))
  ));

  return (
    <div className="content-stack profile-page">
      <div className="profile-hero glass-panel">
        <img className="profile-hero-image" src={profileBannerUrl} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
        <div className="profile-copy">
          <img src={profile.user.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt={profile.user.username} />
          <div className="profile-copy-content">
            <h1>{profile.user.full_name}</h1>
            <p>@{profile.user.username}</p>
            {profile.user.bio && <span>{profile.user.bio}</span>}
            {favoriteTrack && (
              <>
                <Link to={`/releases/${favoriteTrack.release_id}`} className="profile-favorite-track">
                  <img
                    src={favoriteTrack.release_cover || imagePlaceholder}
                    onError={(event) => handleImageError(event, imagePlaceholder)}
                    alt=""
                  />
                  <span>
                    <small>Música preferida</small>
                    <strong>{favoriteTrack.track_title}</strong>
                    <em>{favoriteTrack.artist_name} · {favoriteTrack.release_title}</em>
                  </span>
                  <i aria-hidden="true">♫</i>
                </Link>
                {favoriteTrackVideoId ? (
                  <>
                    <button
                      type="button"
                      className="secondary-btn compact-btn profile-favorite-audio-toggle"
                      aria-expanded={isFavoriteTrackPlaying}
                      onClick={() => setActiveFavoriteTrackId(isFavoriteTrackPlaying ? null : favoriteTrack.id)}
                    >
                      {isFavoriteTrackPlaying ? 'Parar música' : 'Ouvir música'}
                    </button>
                    {isFavoriteTrackPlaying && (
                      <div className="profile-favorite-audio-player">
                        <iframe
                          key={favoriteTrackVideoId}
                          src={`https://www.youtube-nocookie.com/embed/${favoriteTrackVideoId}?autoplay=1&playsinline=1&rel=0`}
                          title={`${favoriteTrack.track_title} — ${favoriteTrack.artist_name}`}
                          allow="autoplay; encrypted-media; picture-in-picture; web-share"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <p className="profile-favorite-audio-note">
                    A reprodução fica disponível quando há um clipe do YouTube vinculado a esta faixa no catálogo.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="profile-social-strip">
        <div className="profile-social-counts">
          <button type="button" onClick={() => void toggleSocialList('followers')}>
            <strong>{Number(profile.social?.followers || 0)}</strong><span>Seguidores</span>
          </button>
          <button type="button" onClick={() => void toggleSocialList('following')}>
            <strong>{Number(profile.social?.following || 0)}</strong><span>Seguindo</span>
          </button>
        </div>
        {!isOwner && (
          <FollowButton
            userId={profile.user.id}
            initialFollowing={Boolean(profile.social?.is_following)}
            onChange={handleProfileFollowChange}
          />
        )}
      </div>

      {socialListMode && (
        <section className="profile-social-list glass-panel">
          <div className="profile-social-list-heading">
            <div>
              <p className="eyebrow">Conexões</p>
              <h2>{socialListMode === 'followers' ? 'Seguidores' : 'Seguindo'}</h2>
            </div>
            <button type="button" className="secondary-btn compact-btn" onClick={() => setSocialListMode('')}>Fechar</button>
          </div>
          {!isLoadingSocialUsers && socialUsers.length > 0 && (
            <div className="listing-filters">
              <input
                type="search"
                value={socialListQuery}
                onChange={(event) => setSocialListQuery(event.target.value)}
                placeholder="Buscar pessoa por nome ou usuário"
                aria-label="Buscar pessoas nesta lista"
              />
            </div>
          )}
          {isLoadingSocialUsers ? (
            <p className="profile-social-list-message">Carregando pessoas…</p>
          ) : socialListError ? (
            <p className="error-text" role="alert">{socialListError}</p>
          ) : visibleSocialUsers.length ? (
            <div className="profile-social-user-list">
              {visibleSocialUsers.map((person) => (
                <article key={person.id} className="profile-social-user">
                  <Link to={`/profile/${person.id}`} className="social-user-link">
                    <img src={person.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                    <span className="social-user-copy">
                      <strong>{person.full_name || person.username}</strong>
                      <small>@{person.username}</small>
                    </span>
                  </Link>
                  <FollowButton userId={person.id} initialFollowing={Boolean(person.followed_by_user)} />
                </article>
              ))}
            </div>
          ) : socialUsers.length ? (
            <p className="profile-social-list-message">Nenhuma pessoa corresponde à busca.</p>
          ) : (
            <p className="profile-social-list-message">Ainda não há pessoas nesta lista.</p>
          )}
        </section>
      )}

      <div className="profile-toolbar">
        <div className="profile-tabs" role="tablist" aria-label="Seções do perfil">
          <button type="button" role="tab" aria-selected={activeTab === 'overview'} className={activeTab === 'overview' ? 'is-active' : ''} onClick={() => setActiveTab('overview')}>Visão geral</button>
          <button type="button" role="tab" aria-selected={activeTab === 'reviews'} className={activeTab === 'reviews' ? 'is-active' : ''} onClick={() => setActiveTab('reviews')}>Avaliações</button>
          <button type="button" role="tab" aria-selected={activeTab === 'playlists'} className={activeTab === 'playlists' ? 'is-active' : ''} onClick={() => setActiveTab('playlists')}>Playlists</button>
          <button type="button" role="tab" aria-selected={activeTab === 'favorites'} className={activeTab === 'favorites' ? 'is-active' : ''} onClick={() => setActiveTab('favorites')}>Curtidas</button>
        </div>
        {canManageProfile && (
          <button
            type="button"
            className="theme-toggle profile-edit-btn"
            onClick={() => {
              if (isEditing) {
                loadProfile();
                setFavoriteTrackQuery('');
                setFavoriteTrackResults([]);
              }
              setIsEditing((value) => !value);
            }}
          >
            {isEditing ? 'Cancelar' : 'Editar perfil'}
          </button>
        )}
      </div>

      {isEditing && canManageProfile && (
        <div className="profile-edit glass-panel">
          <h3>Editar perfil</h3>
          <div className="form-grid">
            <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Nome completo" />
            <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="Nome de usuário" />
            <div className="upload-grid">
              <ImageUploadField
                label="Foto do perfil"
                value={form.avatar_url}
                onChange={(value) => setForm({ ...form, avatar_url: value })}
                placeholder="URL da foto de perfil"
                cropAspectRatio={1}
                onImageUpload={uploadImage}
                onUploadStateChange={(uploading) => setProfileImageUploads((count) => count + (uploading ? 1 : -1))}
              />
              <ImageUploadField
                label="Banner do perfil"
                value={form.banner_url}
                onChange={(value) => setForm({ ...form, banner_url: value })}
                placeholder="URL do banner do perfil"
                cropAspectRatio={3}
                onImageUpload={uploadImage}
                onUploadStateChange={(uploading) => setProfileImageUploads((count) => count + (uploading ? 1 : -1))}
              />
            </div>
            <div className="profile-favorite-picker">
              <label className="auth-field" htmlFor="favorite-track-search">
                Música favorita do perfil
                <input
                  id="favorite-track-search"
                  type="search"
                  value={favoriteTrackQuery}
                  onChange={(event) => setFavoriteTrackQuery(event.target.value)}
                  placeholder="Busque por música, artista ou álbum"
                  autoComplete="off"
                />
              </label>
              <p className="profile-track-search-message">
                O player no perfil usa o clipe do YouTube cadastrado para a faixa; músicas sem clipe continuam aparecendo, mas não terão reprodução aqui.
              </p>
              {selectedFavoriteTrack && (
                <div className="profile-favorite-selection">
                  <img
                    src={selectedFavoriteTrack.release_cover || imagePlaceholder}
                    onError={(event) => handleImageError(event, imagePlaceholder)}
                    alt=""
                  />
                  <span>
                    <strong>{selectedFavoriteTrack.track_title}</strong>
                    <small>{selectedFavoriteTrack.artist_name} · {selectedFavoriteTrack.release_title}</small>
                  </span>
                  <button
                    type="button"
                    className="secondary-btn compact-btn"
                    onClick={() => {
                      setSelectedFavoriteTrack(null);
                      setForm((current) => ({ ...current, favorite_track_id: '' }));
                    }}
                  >
                    Remover
                  </button>
                </div>
              )}
              {isSearchingFavoriteTracks && <p className="profile-track-search-message">Buscando músicas…</p>}
              {favoriteTrackSearchError && <p className="error-text" role="alert">{favoriteTrackSearchError}</p>}
              {favoriteTrackResults.length > 0 && (
                <div className="profile-favorite-results" role="group" aria-label="Resultados de músicas">
                  {favoriteTrackResults.map((track) => (
                    <button
                      type="button"
                      key={track.id}
                      onClick={() => {
                        setSelectedFavoriteTrack(track);
                        setForm((current) => ({ ...current, favorite_track_id: String(track.id) }));
                        setFavoriteTrackQuery('');
                        setFavoriteTrackResults([]);
                      }}
                    >
                      <img src={track.release_cover || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                      <span><strong>{track.track_title}</strong><small>{track.artist_name} · {track.release_title}</small></span>
                    </button>
                  ))}
                </div>
              )}
              {!isSearchingFavoriteTracks && favoriteTrackQuery.trim().length >= 2 && !favoriteTrackSearchError && favoriteTrackResults.length === 0 && (
                <p className="profile-track-search-message">Nenhuma música encontrada.</p>
              )}
            </div>
            <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Biografia" rows="4" />
          </div>
          {profileSaveError && <p className="error-text" role="alert">{profileSaveError}</p>}
          <button type="button" className="primary-btn" disabled={profileImageUploads > 0 || isSavingProfile} onClick={saveProfile}>
            {isSavingProfile ? 'Salvando…' : 'Salvar alterações'}
          </button>
          <form className="profile-account-settings" onSubmit={saveAccountSettings}>
            <div>
              <h4>Acesso e segurança</h4>
              <p>Confirme sua senha atual para trocar o e-mail ou a senha de login.</p>
              <p>Contas que entram somente com Google precisam usar “Esqueci a senha” para criar uma senha do AeroMusic antes de alterar estes dados.</p>
            </div>
            <div className="profile-account-settings-grid">
              <label className="auth-field">
                E-mail de login
                <input
                  type="email"
                  autoComplete="email"
                  value={accountForm.email}
                  onChange={(event) => setAccountForm((current) => ({ ...current, email: event.target.value }))}
                  required
                />
              </label>
              <label className="auth-field">
                Senha atual
                <input
                  type="password"
                  autoComplete="current-password"
                  value={accountForm.current_password}
                  onChange={(event) => setAccountForm((current) => ({ ...current, current_password: event.target.value }))}
                  required
                />
              </label>
              <label className="auth-field">
                Nova senha (opcional)
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={accountForm.new_password}
                  onChange={(event) => setAccountForm((current) => ({ ...current, new_password: event.target.value }))}
                />
              </label>
              <label className="auth-field">
                Confirme a nova senha
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={accountForm.confirm_password}
                  onChange={(event) => setAccountForm((current) => ({ ...current, confirm_password: event.target.value }))}
                />
              </label>
            </div>
            {accountSettingsError && <p className="error-text" role="alert">{accountSettingsError}</p>}
            {accountSettingsNotice && <p className="auth-registration-note" role="status">{accountSettingsNotice}</p>}
            <button type="submit" className="secondary-btn" disabled={isSavingAccountSettings}>
              {isSavingAccountSettings ? 'Atualizando…' : 'Atualizar dados de login'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'overview' && (
        <section className="profile-overview">
          <div className="profile-section-heading">
            <div>
              <p className="eyebrow">Seu espaço AeroMusic</p>
              <h2>Visão geral</h2>
              <p>Acompanhe sua atividade e volte ao que você curte.</p>
            </div>
          </div>

          <div className="profile-stat-grid">
            <button type="button" className="profile-stat-card" onClick={() => setActiveTab('reviews')}>
              <span className="profile-stat-icon" aria-hidden="true">✦</span>
              <strong>{profile.reviews.length}</strong>
              <span>Avaliações</span>
            </button>
            <button type="button" className="profile-stat-card" onClick={() => setActiveTab('playlists')}>
              <span className="profile-stat-icon" aria-hidden="true">♫</span>
              <strong>{profile.playlists.length}</strong>
              <span>Playlists</span>
            </button>
            <button type="button" className="profile-stat-card" onClick={() => setActiveTab('favorites')}>
              <span className="profile-stat-icon" aria-hidden="true">♥</span>
              <strong>{profile.favorites.length}</strong>
              <span>Músicas curtidas</span>
            </button>
          </div>

          <article className="profile-bio-card glass-panel">
            <div className="profile-bio-mark" aria-hidden="true">“</div>
            <div>
              <p className="eyebrow">Um pouco sobre</p>
              <h3>{profile.user.full_name}</h3>
              <p>{profile.user.bio || (isOwner ? 'Adicione uma biografia para contar um pouco sobre você e seus gostos musicais.' : 'Este usuário ainda não adicionou uma biografia.')}</p>
            </div>
          </article>
        </section>
      )}

      {activeTab === 'reviews' && (
        <section className="profile-section">
          <div className="profile-section-heading">
            <div>
              <p className="eyebrow">Opiniões e descobertas</p>
              <h2>Avaliações</h2>
              <p>{visibleProfileReviews.length} de {profile.reviews.length} avaliações</p>
            </div>
          </div>
          <div className="listing-filters">
            <input
              type="search"
              value={profileReviewQuery}
              onChange={(event) => setProfileReviewQuery(event.target.value)}
              placeholder="Buscar por álbum, artista ou comentário"
              aria-label="Buscar avaliações do perfil"
            />
            <select aria-label="Filtrar avaliações por nota" value={profileReviewRatingFilter} onChange={(event) => setProfileReviewRatingFilter(event.target.value)}>
              <option value="all">Todas as notas</option>
              <option value="8">Nota 8 ou mais</option>
              <option value="5">Nota 5 ou mais</option>
            </select>
          </div>
          {visibleProfileReviews.length ? (
            <div className="profile-review-list">
              {visibleProfileReviews.map((review) => (
                <article
                  key={review.id}
                  className="profile-review-card glass-panel"
                  style={{
                    '--review-accent':
                      review.release_accent_color ||
                      review.accent_color ||
                      review.artist_accent_color ||
                      getArtistAccentColor({ name: review.artist_name }),
                  }}
                >
                  <Link to={`/releases/${review.release_id}`} className="profile-review-artwork" aria-label={`Abrir ${review.release_title}`}>
                    <img src={review.release_cover || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                  </Link>
                  <div className="profile-review-copy">
                    <div className="profile-review-heading">
                      <div>
                        <span className="eyebrow">{review.artist_name || 'Lançamento'}</span>
                        <Link to={`/releases/${review.release_id}`} className="profile-review-title">{review.release_title}</Link>
                      </div>
                      <RatingBadge value={review.rating} />
                    </div>
                    <p>{review.review_text || 'Sem comentário escrito.'}</p>
                    {review.track_ratings?.length > 0 && (
                      <div className="profile-track-ranking">
                        <strong>Meu ranking das faixas</strong>
                        <ol>
                          {review.track_ratings.map((item, index) => (
                            <li key={item.track_id}>
                              <span className="profile-track-rank-position">{index + 1}</span>
                              <span className="profile-track-rank-title">{item.title}</span>
                              <RatingBadge value={item.rating} />
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {review.gif_url && <ReviewGif src={review.gif_url} />}
                    <div className="profile-review-footer">
                      <small><time dateTime={getDateTimeAttribute(review.created_at)}>{formatDateTime(review.created_at)}</time></small>
                      <div className="profile-review-actions">
                        <ReviewLikeButton review={review} user={user} />
                        <ReviewComments review={review} user={user} />
                        <ReviewExtraActions>
                          <ShareReviewButton
                            review={{
                              ...review,
                              avatar_url: profile.user.avatar_url,
                              full_name: profile.user.full_name,
                              username: profile.user.username,
                            }}
                            user={user}
                          />
                          <ReviewOwnerActions
                            review={review}
                            user={user}
                            onUpdated={handleReviewUpdated}
                            onDeleted={handleReviewDeleted}
                          />
                        </ReviewExtraActions>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : profile.reviews.length ? (
            <p className="explore-empty-state">Nenhuma avaliação corresponde aos filtros.</p>
          ) : (
            <div className="profile-empty-state glass-panel">
              <span aria-hidden="true">✦</span>
              <h3>Suas avaliações aparecem aqui</h3>
              <p>Avalie um álbum ou EP para compartilhar sua opinião com outras pessoas.</p>
              <Link to="/explore" className="secondary-btn">Explorar lançamentos</Link>
            </div>
          )}
        </section>
      )}

      {activeTab === 'playlists' && (
        <section className="profile-section">
          <div className="profile-section-heading">
            <div>
              <p className="eyebrow">Trilhas para cada momento</p>
              <h2>Playlists</h2>
              <p>{visibleProfilePlaylists.length} de {profile.playlists.length} playlists</p>
            </div>
            {canManageProfile && (
            <div className="profile-playlist-toolbar">
              <button
                type="button"
                className={showPlaylistCreator ? 'secondary-btn' : 'primary-btn'}
                onClick={() => {
                  setShowPlaylistCreator((current) => !current);
                  setPlaylistError('');
                }}
              >
                {showPlaylistCreator ? 'Cancelar' : '+ Criar nova playlist'}
              </button>
            </div>
          )}
          </div>

          {canManageProfile && showPlaylistCreator && (
            <form className="playlist-create-panel glass-panel" onSubmit={(event) => {
              event.preventDefault();
              void createPlaylist();
            }}>
              <div className="playlist-create-art" aria-hidden="true">♫</div>
              <div className="playlist-create-copy">
                <p className="eyebrow">Nova coleção</p>
                <h3>Crie a trilha do seu próximo momento</h3>
                <p>Defina os detalhes e adicione músicas aos poucos para montar sua seleção.</p>
                <div className="playlist-create-form">
                  <input
                    value={playlistName}
                    maxLength={191}
                    onChange={(event) => {
                      setPlaylistName(event.target.value);
                      setPlaylistError('');
                    }}
                    placeholder="Ex.: Noites tranquilas"
                    aria-label="Nome da playlist"
                    required
                    disabled={isCreatingPlaylist}
                  />
                  <textarea
                    value={playlistDescription}
                    maxLength={2000}
                    onChange={(event) => setPlaylistDescription(event.target.value)}
                    placeholder="Descrição (opcional)"
                    aria-label="Descrição da playlist"
                    rows={2}
                    disabled={isCreatingPlaylist}
                  />
                  <label className="playlist-visibility-toggle">
                    <input type="checkbox" checked={playlistIsPublic} onChange={(event) => setPlaylistIsPublic(event.target.checked)} disabled={isCreatingPlaylist} />
                    <span><strong>Playlist pública</strong><small>{playlistIsPublic ? 'Todos podem ver' : 'Só você e colaboradores podem ver'}</small></span>
                  </label>
                  <input
                    type="url"
                    value={playlistCoverUrl}
                    maxLength={512}
                    onChange={(event) => setPlaylistCoverUrl(event.target.value)}
                    placeholder="URL da capa (opcional)"
                    aria-label="URL da capa da playlist"
                    disabled={isCreatingPlaylist}
                  />
                  <div className="playlist-invite-picker">
                    <div className="playlist-invite-heading">
                      <div>
                        <strong>Convidar amigos</strong>
                        <span>Sugestões de quem você segue. Busque também por nome ou @usuário.</span>
                      </div>
                      {playlistInviteUsers.length > 0 && <small>{playlistInviteUsers.length} selecionado{playlistInviteUsers.length === 1 ? '' : 's'}</small>}
                    </div>
                    <input
                      type="search"
                      value={playlistInviteQuery}
                      onChange={(event) => setPlaylistInviteQuery(event.target.value)}
                      placeholder="Pesquisar por nome ou @usuário"
                      aria-label="Pesquisar pessoas para convidar"
                      disabled={isCreatingPlaylist}
                    />
                    {playlistInviteUsers.length > 0 && (
                      <div className="playlist-invite-chips" aria-label="Pessoas selecionadas para o convite">
                        {playlistInviteUsers.map((person) => (
                          <button key={person.id} type="button" className="playlist-invite-chip" onClick={() => removePlaylistInvite(person.id)} aria-label={`Remover convite de @${person.username}`}>
                            <img src={person.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                            <span>@{person.username}</span>
                            <b aria-hidden="true">×</b>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="playlist-invite-results">
                      {isLoadingPlaylistInvites ? (
                        <p role="status">Buscando pessoas…</p>
                      ) : playlistInviteSearchError ? (
                        <p role="alert">{playlistInviteSearchError}</p>
                      ) : visiblePlaylistInviteResults.length ? visiblePlaylistInviteResults.map((person) => (
                        <button key={person.id} type="button" className="playlist-invite-result" onClick={() => addPlaylistInvite(person)} aria-pressed={playlistInviteUsers.some((selected) => Number(selected.id) === Number(person.id))}>
                          <img src={person.avatar_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                          <span>
                            <strong>{person.full_name || person.username}</strong>
                            <small>@{person.username} · {getRelationshipLabel(person)}</small>
                          </span>
                          <b aria-hidden="true">+</b>
                        </button>
                      ))
                      : playlistInviteResults.length
                        ? <p>Todas as pessoas encontradas já foram selecionadas.</p>
                        : playlistInviteQuery.trim().length >= 2
                          ? <p>Nenhuma pessoa encontrada. Confira o nome ou @usuário.</p>
                          : <p>Você ainda não segue ninguém. Busque para encontrar pessoas.</p>}
                    </div>
                    {playlistInviteQuery.trim().length === 1 && <small className="playlist-invite-hint">Digite mais um caractere para buscar toda a comunidade. Enquanto isso, veja suas sugestões.</small>}
                  </div>
                  <button type="submit" className="primary-btn" disabled={isCreatingPlaylist}>
                    {isCreatingPlaylist ? 'Criando...' : 'Criar playlist'}
                  </button>
                </div>
                {playlistError && <p className="playlist-form-error" role="alert">{playlistError}</p>}
              </div>
            </form>
          )}

          <div className="listing-filters">
            <input
              type="search"
              value={profilePlaylistQuery}
              onChange={(event) => setProfilePlaylistQuery(event.target.value)}
              placeholder="Buscar playlists por nome ou descrição"
              aria-label="Buscar playlists do perfil"
            />
          </div>
          {visibleProfilePlaylists.length ? (
            <div className="profile-playlist-grid">
              {visibleProfilePlaylists.map((playlist) => (
                <Link to={`/playlists/${playlist.id}`} key={playlist.id} className="profile-playlist-card glass-panel">
                  <div className="profile-playlist-artwork">
                    <img src={playlist.cover_url || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                    <span aria-hidden="true">♫</span>
                  </div>
                  <div className="profile-playlist-copy">
                    <h3>{playlist.name}</h3>
                    <p>{playlist.description || 'Uma seleção pessoal de músicas.'}</p>
                    <small>
                      {Number(playlist.track_count || 0)} {Number(playlist.track_count || 0) === 1 ? 'música' : 'músicas'}
                      {Number(playlist.collaborator_count || 0) > 0 ? ' · Compartilhada' : ''}
                    </small>
                  </div>
                  <span className="profile-playlist-open" aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          ) : profile.playlists.length ? (
            <p className="explore-empty-state">Nenhuma playlist corresponde à busca.</p>
          ) : (
            <div className="profile-empty-state glass-panel">
              <span aria-hidden="true">♫</span>
              <h3>Nenhuma playlist por enquanto</h3>
              <p>{isOwner ? 'Crie uma playlist para organizar as músicas que combinam com você.' : 'Este usuário ainda não criou playlists.'}</p>
            </div>
          )}
        </section>
      )}

      {activeTab === 'favorites' && (
        <section className="profile-section">
          <div className="profile-section-heading">
            <div>
              <p className="eyebrow">Músicas que ficam com você</p>
              <h2>Curtidas</h2>
              <p>{visibleFavorites.length} de {profile.favorites.length} músicas curtidas</p>
            </div>
          </div>
          <div className="listing-filters">
            <input
              type="search"
              value={favoriteQuery}
              onChange={(event) => setFavoriteQuery(event.target.value)}
              placeholder="Buscar música, artista ou álbum"
              aria-label="Buscar músicas curtidas"
            />
          </div>
          {visibleFavorites.length ? (
            <div className="profile-favorite-grid">
              {visibleFavorites.map((favorite) => (
                <Link key={favorite.id} to={`/releases/${favorite.release_id}`} className="profile-favorite-card glass-panel">
                  <img src={favorite.release_cover || imagePlaceholder} onError={(event) => handleImageError(event, imagePlaceholder)} alt="" />
                  <div>
                    <span className="profile-favorite-heart" aria-hidden="true">♥</span>
                    <h3>{favorite.track_title}</h3>
                    <p>{favorite.artist_name}</p>
                    <small>{favorite.release_title}</small>
                  </div>
                  <span className="profile-favorite-open" aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          ) : profile.favorites.length ? (
            <p className="explore-empty-state">Nenhuma música corresponde à busca.</p>
          ) : (
            <div className="profile-empty-state glass-panel">
              <span aria-hidden="true">♥</span>
              <h3>Suas músicas curtidas aparecem aqui</h3>
              <p>Toque no coração em uma música para guardá-la nesta coleção.</p>
              <Link to="/explore" className="secondary-btn">Encontrar músicas</Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function AuthPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [authSearchParams, setAuthSearchParams] = useSearchParams();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', full_name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [registrationApprovalRequired, setRegistrationApprovalRequired] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [registrationSettingsError, setRegistrationSettingsError] = useState('');

  useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  useEffect(() => {
    const fragmentParams = new URLSearchParams(window.location.hash.slice(1));
    const googleToken = fragmentParams.get('google_token');
    const hasGoogleError = authSearchParams.has('google_error');
    if (hasGoogleError) {
      setError(authSearchParams.get('google_error') === 'not_configured'
        ? 'O login com Google ainda não está configurado no servidor.'
        : 'Não foi possível concluir o login com Google.');
    }
    if (googleToken) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    if (hasGoogleError) {
      const next = new URLSearchParams(authSearchParams);
      next.delete('google_error');
      setAuthSearchParams(next, { replace: true });
    }
    if (!googleToken) return;
    api.get('/auth/me', { headers: { Authorization: `Bearer ${googleToken}` } })
      .then(({ data }) => { login(googleToken, data.user); navigate('/', { replace: true }); })
      .catch(() => setError('Não foi possível concluir o login com Google.'));
  }, [authSearchParams, login, navigate, setAuthSearchParams]);

  useEffect(() => {
    const token = authSearchParams.get('reset_token');
    if (!token) return;
    setResetToken(token);
    setAuthMode('forgot');
    setResetMessage('');
    const next = new URLSearchParams(authSearchParams);
    next.delete('reset_token');
    setAuthSearchParams(next, { replace: true });
  }, [authSearchParams, setAuthSearchParams]);

  useEffect(() => {
    let active = true;
    api.get('/auth/registration-settings')
      .then(({ data }) => {
        if (active) setRegistrationApprovalRequired(Boolean(data.approval_required));
      })
      .catch((settingsError) => {
        console.error('Unable to load registration settings:', settingsError);
        if (active) setRegistrationSettingsError('Não foi possível carregar as configurações de aprovação.');
      });

    return () => { active = false; };
  }, []);

  const requestPasswordReset = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/auth/forgot-password', { email: resetEmail });
      setResetMessage(data.message);
    } catch (err) { setError(err.response?.data?.error || 'Não foi possível solicitar a recuperação.'); }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api.post('/auth/reset-password', { token: resetToken, password: form.password });
      setResetMessage('Senha redefinida. Agora você já pode entrar.');
      setResetToken('');
      setForm((current) => ({ ...current, password: '' }));
      setAuthMode('login');
      setMode('login');
    } catch (err) { setError(err.response?.data?.error || 'Não foi possível redefinir a senha.'); }
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      const url = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = mode === 'login' ? { username: form.username, password: form.password } : { ...form };
      const res = await api.post(url, payload);
      login(res.data.token, res.data.user);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Falha na autenticação.');
    }
  };

  return (
    <div className="auth-wrap">
      <section className="auth-intro">
        <div className="auth-intro-brand">
          <span className="auth-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          </span>
          <span><strong>AEROMUSIC</strong><small>O SOM DA SUA COMUNIDADE</small></span>
        </div>

        <div className="auth-intro-copy">
          <p className="auth-eyebrow">OUÇA. SINTA. COMPARTILHE.</p>
          <h1>Seu próximo <span>álbum favorito</span> está por aqui.</h1>
          <p>Encontre lançamentos, descubra artistas e compartilhe o que a música faz você sentir.</p>
        </div>

        <div className="auth-community-card">
          <div className="auth-waveform" aria-hidden="true">{Array.from({ length: 19 }, (_, index) => <i key={index} />)}</div>
          <div><strong>Mais do que dar o play.</strong><span>Uma comunidade feita para quem vive música.</span></div>
          <span className="auth-community-icon" aria-hidden="true">+</span>
        </div>
      </section>

      <div className="auth-box glass-panel">
        <div className="auth-box-heading">
          <p className="auth-eyebrow">{authMode === 'forgot' ? 'RECUPERE SEU ACESSO' : mode === 'login' ? 'BOM TER VOCÊ DE VOLTA' : 'ENTRE PARA A COMUNIDADE'}</p>
          <h2>{authMode === 'forgot' ? 'Vamos recuperar sua conta.' : mode === 'login' ? 'A música continua.' : 'Sua jornada começa aqui.'}</h2>
          <p>{authMode === 'forgot' ? 'Enviaremos um link seguro para o e-mail cadastrado.' : mode === 'login' ? 'Entre na sua conta para continuar.' : 'Crie sua conta e encontre seu próximo som favorito.'}</p>
        </div>

        {authMode !== 'forgot' && <div className="auth-toggle" role="group" aria-label="Tipo de acesso">
          <button aria-pressed={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }} type="button">Entrar</button>
          <button aria-pressed={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }} type="button">Criar conta</button>
        </div>}

        {authMode === 'forgot' ? (
          <form onSubmit={resetToken ? resetPassword : requestPasswordReset} className="auth-form">
            <label className="auth-field">{resetToken ? 'Nova senha' : 'E-mail da conta'}
              {resetToken ? <input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength={6} required /> : <input type="email" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} placeholder="voce@email.com" required />}
            </label>
            {resetMessage && <p className="auth-registration-note" role="status">{resetMessage}</p>}
            {error && <p className="error-text" role="alert">{error}</p>}
            <button className="primary-btn auth-submit" type="submit">{resetToken ? 'Salvar nova senha' : 'Enviar recuperação'} <span aria-hidden="true">→</span></button>
            <button type="button" className="auth-text-button" onClick={() => { setAuthMode('login'); setResetToken(''); setResetMessage(''); setError(''); }}>Voltar para entrar</button>
          </form>
        ) : <form onSubmit={submit} className="auth-form">
          {mode === 'register' && (
            <>
              <label className="auth-field">Nome
                <input autoComplete="given-name" placeholder="Como podemos chamar você?" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
              </label>
              <label className="auth-field">E-mail
                <input type="email" autoComplete="email" placeholder="voce@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </label>
            </>
          )}

          <label className="auth-field">{mode === 'login' ? 'Nome de usuário ou e-mail' : 'Nome de usuário'}
            <input autoComplete="username" placeholder={mode === 'login' ? 'Seu usuário ou e-mail' : 'Seu nome de usuário'} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          </label>
          <label className="auth-field">Senha
            <div className="password-field"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Sua senha" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>{showPassword ? '◉' : '◌'}</button></div>
          </label>

          {mode === 'register' && (
            <label className="auth-field">Confirmar senha
              <div className="password-field"><input type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Digite a senha novamente" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}>{showConfirmPassword ? '◉' : '◌'}</button></div>
            </label>
          )}

          {error && <p className="error-text" role="alert">{error}</p>}
          {mode === 'register' && registrationApprovalRequired !== null && (
            <p className="auth-registration-note" role="status">
              {registrationApprovalRequired
                ? 'Após o cadastro, seu perfil aguardará aprovação do ADM antes de liberar interações.'
                : 'A aprovação manual está desativada. Você poderá interagir assim que criar sua conta.'}
            </p>
          )}
          {mode === 'register' && registrationSettingsError && (
            <p className="auth-registration-note" role="status">{registrationSettingsError}</p>
          )}
          <button className="primary-btn auth-submit" type="submit">
            {mode === 'login' ? 'Entrar no AeroMusic' : 'Criar minha conta'}
            <span aria-hidden="true">→</span>
          </button>
        </form>}

        {authMode !== 'forgot' && resetMessage && <p className="auth-registration-note" role="status">{resetMessage}</p>}
        {authMode !== 'forgot' && mode === 'login' && <div className="auth-extra-actions"><button type="button" className="auth-text-button" onClick={() => { setAuthMode('forgot'); setError(''); setResetMessage(''); }}>Esqueci minha senha</button><button type="button" className="google-login-btn" onClick={() => { window.location.href = '/api/auth/google'; }}>Continuar com Google</button></div>}

        <p className="auth-privacy-note">Sua próxima descoberta musical está a poucos segundos.</p>
      </div>
    </div>
  );
}

const getImageCropRect = (image, aspectRatio, zoom, horizontal, vertical) => {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  let width;
  let height;

  if (sourceWidth / sourceHeight > aspectRatio) {
    height = sourceHeight;
    width = height * aspectRatio;
  } else {
    width = sourceWidth;
    height = width / aspectRatio;
  }

  width /= zoom;
  height /= zoom;
  return {
    x: (sourceWidth - width) * (horizontal / 100),
    y: (sourceHeight - height) * (vertical / 100),
    width,
    height,
  };
};

const drawImageCrop = (image, canvas, aspectRatio, settings, maxSide) => {
  const width = aspectRatio >= 1 ? maxSide : Math.round(maxSide * aspectRatio);
  const height = aspectRatio >= 1 ? Math.round(maxSide / aspectRatio) : maxSide;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return false;

  const rect = getImageCropRect(image, aspectRatio, settings.zoom, settings.horizontal, settings.vertical);
  context.clearRect(0, 0, width, height);
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height);
  return true;
};

function ImageUploadField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  onImageUpload,
  onUploadStateChange,
  cropAspectRatio,
}) {
  const inputRef = useRef(null);
  const cropImageRef = useRef(null);
  const cropPreviewRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [pendingCrop, setPendingCrop] = useState(null);
  const [cropSettings, setCropSettings] = useState({ zoom: 1, horizontal: 50, vertical: 50 });
  const [isCropImageLoaded, setIsCropImageLoaded] = useState(false);
  const [cropError, setCropError] = useState('');
  const aspectRatio = Number(cropAspectRatio);
  const canCrop = Number.isFinite(aspectRatio) && aspectRatio > 0;

  useEffect(() => {
    const objectUrl = pendingCrop?.url;
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [pendingCrop?.url]);

  useEffect(() => {
    if (!pendingCrop || !isCropImageLoaded || !cropImageRef.current || !cropPreviewRef.current) return;
    if (!drawImageCrop(cropImageRef.current, cropPreviewRef.current, aspectRatio, cropSettings, 480)) {
      setCropError('Não foi possível pré-visualizar esta imagem.');
    }
  }, [aspectRatio, cropSettings, isCropImageLoaded, pendingCrop]);

  useEffect(() => {
    if (!pendingCrop) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !isUploading) setPendingCrop(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isUploading, pendingCrop]);

  const uploadSelectedFile = async (file) => {
    setUploadError('');
    setIsUploading(true);
    onUploadStateChange?.(true);
    try {
      onChange(await onImageUpload(file));
      return true;
    } catch (error) {
      console.error('Image upload failed:', error);
      setUploadError(error.response?.data?.error || 'Não foi possível enviar a imagem. Tente novamente.');
      return false;
    } finally {
      setIsUploading(false);
      onUploadStateChange?.(false);
    }
  };

  const handleSelectedFile = async (file) => {
    if (!file) return;

    const supportedType = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type);
    const supportedExtension = /\.(jpe?g|png|gif|webp)$/i.test(file.name);
    if (!supportedType && !supportedExtension) {
      setUploadError('Selecione uma imagem JPG, PNG, GIF ou WebP.');
      return;
    }

    setUploadError('');
    const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
    if (canCrop && !isGif) {
      setCropSettings({ zoom: 1, horizontal: 50, vertical: 50 });
      setIsCropImageLoaded(false);
      setCropError('');
      setPendingCrop({ file, url: URL.createObjectURL(file) });
      return;
    }
    await uploadSelectedFile(file);
  };

  const applyCrop = async () => {
    const image = cropImageRef.current;
    if (!pendingCrop || !image || !isCropImageLoaded) return;
    setCropError('');

    try {
      const canvas = document.createElement('canvas');
      if (!drawImageCrop(image, canvas, aspectRatio, cropSettings, 1600)) {
        throw new Error('Não foi possível preparar esta imagem.');
      }

      const mimeType = pendingCrop.file.type === 'image/png'
        ? 'image/png'
        : pendingCrop.file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, mimeType, 0.92));
      if (!blob) throw new Error('Não foi possível preparar esta imagem.');

      const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
      const baseName = pendingCrop.file.name.replace(/\.[^.]+$/, '') || 'imagem';
      const croppedFile = new File([blob], `${baseName}-cortada.${extension}`, { type: blob.type });
      if (await uploadSelectedFile(croppedFile)) setPendingCrop(null);
    } catch (error) {
      console.error('Image crop failed:', error);
      setCropError(error.message || 'Não foi possível ajustar esta imagem.');
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    void handleSelectedFile(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    void handleSelectedFile(file);
  };

  return (
    <div
      className={`image-upload-field glass-panel ${isDragging ? 'is-dragging' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <div className="image-upload-header">
        <span>{label}</span>
        <button type="button" className="secondary-btn compact-btn" disabled={isUploading} onClick={() => inputRef.current?.click()}>
          {isUploading ? 'Enviando...' : 'Carregar imagem'}
        </button>
      </div>
      <input ref={inputRef} type="file" accept=".jpg,.jpeg,.png,.gif,.webp" hidden onChange={handleFileChange} />
      <div className="image-preview" style={{ '--image-preview-ratio': canCrop ? aspectRatio : 1 }}>
        {value ? (
          <img src={value} alt={label} />
        ) : (
          <div className="image-empty-state">Sem imagem</div>
        )}
      </div>
      <div className="image-drop-hint">
        {hint || 'Arraste e solte ou use a URL abaixo'}
        {canCrop && <span> GIFs são enviados sem recorte para manter a animação.</span>}
      </div>
      {uploadError && <p className="image-upload-error" role="alert">{uploadError}</p>}
      <input type="url" maxLength={512} value={value} placeholder={placeholder} disabled={isUploading} onChange={(e) => onChange(e.target.value)} />
      {pendingCrop && createPortal(
        <div
          className="image-crop-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isUploading) setPendingCrop(null);
          }}
        >
          <section className="image-crop-dialog" role="dialog" aria-modal="true" aria-label={`Ajustar ${label.toLowerCase()}`}>
            <header>
              <div>
                <p className="eyebrow">Enquadramento</p>
                <h2>Ajuste a imagem</h2>
              </div>
              <button type="button" className="image-crop-close" onClick={() => setPendingCrop(null)} disabled={isUploading} aria-label="Cancelar ajuste">
                ×
              </button>
            </header>
            <p className="image-crop-help">Escolha a parte da imagem que será exibida e ajuste o zoom.</p>
            <img
              ref={cropImageRef}
              className="image-crop-source"
              src={pendingCrop.url}
              alt=""
              onLoad={() => setIsCropImageLoaded(true)}
              onError={() => setCropError('Não foi possível abrir esta imagem.')}
            />
            <div className="image-crop-preview" style={{ '--crop-aspect-ratio': aspectRatio }}>
              <canvas ref={cropPreviewRef} aria-label="Prévia do enquadramento" />
            </div>
            <label className="image-crop-control">
              Zoom
              <input
                type="range"
                min="1"
                max="3"
                step="0.01"
                value={cropSettings.zoom}
                onChange={(event) => setCropSettings((current) => ({ ...current, zoom: Number(event.target.value) }))}
                disabled={!isCropImageLoaded || isUploading}
              />
            </label>
            <label className="image-crop-control">
              Horizontal
              <input
                type="range"
                min="0"
                max="100"
                value={cropSettings.horizontal}
                onChange={(event) => setCropSettings((current) => ({ ...current, horizontal: Number(event.target.value) }))}
                disabled={!isCropImageLoaded || isUploading}
              />
            </label>
            <label className="image-crop-control">
              Vertical
              <input
                type="range"
                min="0"
                max="100"
                value={cropSettings.vertical}
                onChange={(event) => setCropSettings((current) => ({ ...current, vertical: Number(event.target.value) }))}
                disabled={!isCropImageLoaded || isUploading}
              />
            </label>
            {(cropError || uploadError) && <p className="image-crop-error" role="alert">{cropError || uploadError}</p>}
            <footer>
              <button type="button" className="secondary-btn" onClick={() => setPendingCrop(null)} disabled={isUploading}>
                Cancelar
              </button>
              <button type="button" className="primary-btn" onClick={() => void applyCrop()} disabled={!isCropImageLoaded || isUploading}>
                {isUploading ? 'Enviando…' : 'Aplicar e enviar'}
              </button>
            </footer>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}

function AdminPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeAdminSection, setActiveAdminSection] = useState('catalog');
  const [stats, setStats] = useState({ artists: { count: 0 }, releases: { count: 0 }, users: { count: 0 }, reviews: { count: 0 } });
  const [artistList, setArtistList] = useState([]);
  const [releaseList, setReleaseList] = useState([]);
  const [featuredList, setFeaturedList] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminReviews, setAdminReviews] = useState([]);
  const [moderationQuery, setModerationQuery] = useState('');
  const [moderationUserStatus, setModerationUserStatus] = useState('all');
  const [moderationReviewRating, setModerationReviewRating] = useState('all');
  const [artistListQuery, setArtistListQuery] = useState('');
  const [artistListGenre, setArtistListGenre] = useState('Todos');
  const [releaseListQuery, setReleaseListQuery] = useState('');
  const [releaseListType, setReleaseListType] = useState('Todos');
  const [featuredListQuery, setFeaturedListQuery] = useState('');
  const [isLoadingModeration, setIsLoadingModeration] = useState(false);
  const [profileApprovalEnabled, setProfileApprovalEnabled] = useState(null);
  const [isLoadingProfileApproval, setIsLoadingProfileApproval] = useState(true);
  const [isSavingProfileApproval, setIsSavingProfileApproval] = useState(false);
  const [artistImageUploads, setArtistImageUploads] = useState(0);
  const [isReleaseCoverUploading, setIsReleaseCoverUploading] = useState(false);
  const [editingArtistId, setEditingArtistId] = useState(null);
  const [editingReleaseId, setEditingReleaseId] = useState(null);
  const [editingFeaturedId, setEditingFeaturedId] = useState(null);
  const [adminError, setAdminError] = useState('');
  const [adminNotice, setAdminNotice] = useState('');
  const [musicBrainzArtistResults, setMusicBrainzArtistResults] = useState([]);
  const [musicBrainzReleaseResults, setMusicBrainzReleaseResults] = useState([]);
  const [musicBrainzReleaseQuery, setMusicBrainzReleaseQuery] = useState('');
  const [isSearchingMusicBrainzArtists, setIsSearchingMusicBrainzArtists] = useState(false);
  const [isSearchingMusicBrainzReleases, setIsSearchingMusicBrainzReleases] = useState(false);
  const [loadingMusicBrainzReleaseId, setLoadingMusicBrainzReleaseId] = useState('');
  const [loadingLyricsTrackIndexes, setLoadingLyricsTrackIndexes] = useState([]);
  const [lyricsTranslationSource, setLyricsTranslationSource] = useState('auto');
  const [artistForm, setArtistForm] = useState({ name: '', bio: '', image_url: '', banner_url: '', genres: '', accent_color: '' });
  const [releaseForm, setReleaseForm] = useState({
    title: '',
    artist_id: '',
    artist_name: '',
    featured_artist_ids: [],
    accent_color: '',
    cover_url: '',
    release_type: 'Album',
    release_date: '',
    genre: '',
    description: '',
    tracks: [{ title: '', duration: '3:00', explicit: false, youtube_url: '', lyrics: '', translation: '', featured_artist_ids: [], featured_artist_search: '' }],
  });
  const [genreOptions, setGenreOptions] = useState(MUSIC_GENRES);
  const [newGenreName, setNewGenreName] = useState('');
  const [isCreatingGenre, setIsCreatingGenre] = useState(false);
  const [featuredForm, setFeaturedForm] = useState({ release_id: '', sort_order: 1, banner_url: '', description: '' });
  const [isFeaturedBannerUploading, setIsFeaturedBannerUploading] = useState(false);

  const reportAdminError = (error, fallback) => {
    const message = error.response?.data?.error;
    setAdminNotice('');
    setAdminError(typeof message === 'string' && message ? message : fallback);
  };

  const refreshCatalogLists = async () => {
    try {
      const [artistsRes, releasesRes, featuredRes, genresRes] = await Promise.all([
        api.get('/artists'),
        api.get('/releases'),
        api.get('/admin/featured'),
        api.get('/genres'),
      ]);
      setArtistList(artistsRes.data || []);
      setReleaseList(releasesRes.data || []);
      setFeaturedList(featuredRes.data || []);
      setGenreOptions(mergeGenreOptions(genresRes.data));
    } catch (error) {
      console.error(error);
      reportAdminError(error, 'Não foi possível carregar o catálogo. Consulte os logs do servidor.');
    }
  };

  useEffect(() => {
    api.get('/dashboard')
      .then((res) => setStats(res.data))
      .catch((error) => reportAdminError(error, 'Não foi possível carregar o painel administrativo.'));
    api.get('/admin/settings/profile-approval')
      .then(({ data }) => setProfileApprovalEnabled(Boolean(data.enabled)))
      .catch((error) => reportAdminError(error, 'Não foi possível carregar a configuração de aprovação de perfis.'))
      .finally(() => setIsLoadingProfileApproval(false));
    refreshCatalogLists();
  }, [user]);

  useEffect(() => {
    if (!['approvals', 'moderation'].includes(activeAdminSection)) return undefined;
    let active = true;
    setIsLoadingModeration(true);
    const userRequest = activeAdminSection === 'approvals'
      ? api.get('/admin/users?approval=pending')
      : api.get('/admin/users');
    const reviewRequest = activeAdminSection === 'moderation'
      ? api.get('/admin/reviews')
      : Promise.resolve({ data: [] });
    Promise.all([userRequest, reviewRequest])
      .then(([usersResponse, reviewsResponse]) => {
        if (!active) return;
        setAdminUsers(usersResponse.data || []);
        if (activeAdminSection === 'moderation') setAdminReviews(reviewsResponse.data || []);
      })
      .catch((error) => {
        if (active) reportAdminError(error, activeAdminSection === 'approvals'
          ? 'Não foi possível carregar os perfis pendentes.'
          : 'Não foi possível carregar as ferramentas de moderação.');
      })
      .finally(() => {
        if (active) setIsLoadingModeration(false);
      });

    return () => { active = false; };
  }, [activeAdminSection]);

  const resetArtistForm = () => {
    setEditingArtistId(null);
    setArtistForm({ name: '', bio: '', image_url: '', banner_url: '', genres: '', accent_color: '' });
    setMusicBrainzArtistResults([]);
  };

  const searchMusicBrainzArtists = async () => {
    const query = artistForm.name.trim();
    if (!query) {
      setAdminError('Informe o nome do artista para buscar no MusicBrainz.');
      return;
    }

    setAdminError('');
    setAdminNotice('');
    setMusicBrainzArtistResults([]);
    setIsSearchingMusicBrainzArtists(true);
    try {
      const response = await api.get('/admin/musicbrainz/artists', { params: { q: query } });
      setMusicBrainzArtistResults(response.data || []);
      if (!response.data?.length) setAdminNotice('Nenhum artista encontrado no MusicBrainz.');
    } catch (error) {
      reportAdminError(error, 'Não foi possível consultar o MusicBrainz agora.');
    } finally {
      setIsSearchingMusicBrainzArtists(false);
    }
  };

  const searchMusicBrainzReleases = async () => {
    const query = musicBrainzReleaseQuery.trim();
    if (!releaseForm.artist_name) {
      setAdminError('Selecione um artista cadastrado antes de buscar lançamentos.');
      return;
    }
    if (!query) {
      setAdminError('Informe o título do lançamento para buscar no MusicBrainz.');
      return;
    }

    setAdminError('');
    setAdminNotice('');
    setMusicBrainzReleaseResults([]);
    setIsSearchingMusicBrainzReleases(true);
    try {
      const response = await api.get('/admin/musicbrainz/releases', {
        params: { q: query, artist: releaseForm.artist_name },
      });
      setMusicBrainzReleaseResults(response.data || []);
      if (!response.data?.length) setAdminNotice('Nenhum lançamento encontrado no MusicBrainz para esse artista e título.');
    } catch (error) {
      reportAdminError(error, 'Não foi possível consultar o MusicBrainz agora.');
    } finally {
      setIsSearchingMusicBrainzReleases(false);
    }
  };

  const importMusicBrainzRelease = async (release) => {
    const hasTrackDetails = releaseForm.tracks.some((track) => (
      track.title || track.youtube_url || track.lyrics || track.translation || track.featured_artist_ids?.length
    ));
    if (hasTrackDetails && !window.confirm('Importar esta lista substituirá as faixas preenchidas no formulário. Deseja continuar?')) {
      return;
    }

    setAdminError('');
    setAdminNotice('');
    setLoadingMusicBrainzReleaseId(release.id);
    try {
      const response = await api.get(`/admin/musicbrainz/releases/${release.id}`);
      const importedTracks = (response.data.tracks || []).map((track) => ({
        title: track.title || '',
        duration: track.duration || '',
        explicit: false,
        youtube_url: '',
        lyrics: '',
        translation: '',
        featured_artist_ids: [],
        featured_artist_search: '',
      }));
      const primaryType = release.type === 'EP' || release.type === 'Single' ? release.type : 'Album';
      setReleaseForm((current) => ({
        ...current,
        title: release.title,
        release_type: primaryType,
        release_date: response.data.release_date || '',
        cover_url: response.data.cover_url || current.cover_url,
        genre: [...new Map(
          [...splitGenreNames(current.genre), ...(release.genres || [])]
            .map((genre) => [normalizeGenre(genre), genre])
        ).values()].join(', '),
        tracks: importedTracks.length ? importedTracks : current.tracks,
      }));
      setGenreOptions((current) => mergeGenreOptions([...current, ...(release.genres || [])]));
      setMusicBrainzReleaseQuery(release.title);
      const dateNotice = !response.data.release_date
        ? ' O MusicBrainz não forneceu uma data completa; informe-a antes de salvar.'
        : '';
      setAdminNotice(importedTracks.length
        ? `Dados e faixas importados. Revise tudo antes de salvar; biografia, imagem do artista, letras e links não são fornecidos pelo MusicBrainz.${dateNotice}`
        : `Dados importados, mas o MusicBrainz não forneceu uma lista de faixas para este lançamento.${dateNotice}`);
    } catch (error) {
      reportAdminError(error, 'Não foi possível carregar as faixas no MusicBrainz agora.');
    } finally {
      setLoadingMusicBrainzReleaseId('');
    }
  };

  const submitArtist = async (e) => {
    e.preventDefault();
    setAdminError('');
    const payload = {
      ...artistForm,
      genres: artistForm.genres.split(',').map((g) => g.trim()).filter(Boolean),
    };

    try {
      if (editingArtistId) {
        await api.put(`/artists/${editingArtistId}`, payload);
      } else {
        await api.post('/artists', payload);
      }

      alert(editingArtistId ? 'Artista atualizado com sucesso.' : 'Artista criado.');
      resetArtistForm();
      refreshCatalogLists();
    } catch (error) {
      reportAdminError(error, 'Não foi possível salvar o artista. Consulte os logs do servidor.');
    }
  };

  const updateTrack = (index, field, value) => {
    setReleaseForm((prev) => ({
      ...prev,
      tracks: prev.tracks.map((track, trackIndex) => (trackIndex === index ? { ...track, [field]: value } : track)),
    }));
  };

  const addTrackFeaturedArtist = (index, artist) => {
    setReleaseForm((current) => ({
      ...current,
      tracks: current.tracks.map((track, trackIndex) => {
        if (trackIndex !== index) return track;
        const artistIds = new Set((track.featured_artist_ids || []).map(String));
        artistIds.add(String(artist.id));
        return {
          ...track,
          featured_artist_ids: [...artistIds],
          featured_artist_search: '',
        };
      }),
    }));
  };

  const removeTrackFeaturedArtist = (index, artistId) => {
    setReleaseForm((current) => ({
      ...current,
      tracks: current.tracks.map((track, trackIndex) => (
        trackIndex === index
          ? {
            ...track,
            featured_artist_ids: (track.featured_artist_ids || []).filter((id) => String(id) !== String(artistId)),
          }
          : track
      )),
    }));
  };

  const setTrackLyricsLoading = (index, isLoading) => {
    setLoadingLyricsTrackIndexes((current) => (
      isLoading
        ? [...new Set([...current, index])]
        : current.filter((trackIndex) => trackIndex !== index)
    ));
  };

  const searchTrackLyrics = async (index) => {
    const track = releaseForm.tracks[index];
    if (!track?.title?.trim()) {
      setAdminError('Informe o nome da faixa antes de buscar a letra.');
      return;
    }
    if (!releaseForm.artist_name?.trim()) {
      setAdminError('Selecione o artista antes de buscar a letra.');
      return;
    }

    const durationParts = String(track.duration || '').split(':').map((part) => Number(part));
    const durationSeconds = durationParts.length === 2
      ? (durationParts[0] * 60) + durationParts[1]
      : durationParts.length === 3
        ? (durationParts[0] * 3600) + (durationParts[1] * 60) + durationParts[2]
        : 0;

    setAdminError('');
    setAdminNotice('');
    setTrackLyricsLoading(index, true);
    try {
      const response = await api.get('/admin/lyrics/search', {
        params: {
          artist: releaseForm.artist_name,
          track: track.title,
          album: releaseForm.title,
          duration: durationSeconds,
        },
      });
      const lyrics = response.data?.lyrics?.trim();
      if (!lyrics) throw new Error('A resposta não contém a letra.');
      if (track.lyrics?.trim() && !window.confirm('Substituir a letra original já preenchida pela letra encontrada?')) return;
      updateTrack(index, 'lyrics', lyrics);
      setAdminNotice('Letra encontrada no LRCLIB e adicionada ao cadastro.');
    } catch (error) {
      reportAdminError(error, 'Não foi possível encontrar ou carregar a letra.');
    } finally {
      setTrackLyricsLoading(index, false);
    }
  };

  const translateTrackLyrics = async (index) => {
    const track = releaseForm.tracks[index];
    if (!track?.lyrics?.trim()) {
      setAdminError('Preencha ou busque a letra original antes de traduzir.');
      return;
    }

    setAdminError('');
    setAdminNotice('');
    setTrackLyricsLoading(index, true);
    try {
      const response = await api.post('/admin/lyrics/translate', {
        text: track.lyrics,
        source: lyricsTranslationSource,
      });
      const translation = response.data?.translation?.trim();
      if (!translation) throw new Error('A resposta não contém a tradução.');
      if (track.translation?.trim() && !window.confirm('Substituir a tradução já preenchida pela nova tradução?')) return;
      updateTrack(index, 'translation', translation);
      setAdminNotice(`Tradução concluída pelo ${response.data?.source || 'MyMemory'}.`);
    } catch (error) {
      reportAdminError(error, 'Não foi possível traduzir a letra.');
    } finally {
      setTrackLyricsLoading(index, false);
    }
  };

  const toggleReleaseGenre = (genre) => {
    setReleaseForm((current) => {
      const currentGenres = splitGenreNames(current.genre);
      const selected = currentGenres.some((item) => normalizeGenre(item) === normalizeGenre(genre));
      const nextGenres = selected
        ? currentGenres.filter((item) => normalizeGenre(item) !== normalizeGenre(genre))
        : [...currentGenres, genre];

      return { ...current, genre: nextGenres.join(', ') };
    });
  };

  const selectReleaseGenre = (genre) => {
    setReleaseForm((current) => {
      const currentGenres = splitGenreNames(current.genre);
      if (currentGenres.some((item) => normalizeGenre(item) === normalizeGenre(genre))) return current;
      return { ...current, genre: [...currentGenres, genre].join(', ') };
    });
  };

  const createReleaseGenre = async () => {
    const name = newGenreName.trim().replace(/\s+/g, ' ');
    if (!name) return;

    setAdminError('');
    setAdminNotice('');
    const existing = genreOptions.find((genre) => normalizeGenre(genre) === normalizeGenre(name));
    if (existing) {
      selectReleaseGenre(existing);
      setNewGenreName('');
      setAdminNotice(`O gênero "${existing}" já existe e foi selecionado.`);
      return;
    }

    setIsCreatingGenre(true);
    try {
      const response = await api.post('/genres', { name });
      const createdGenre = response.data?.name;
      if (typeof createdGenre !== 'string' || !createdGenre.trim()) {
        throw new Error('A resposta do servidor não contém o gênero criado.');
      }

      setGenreOptions((current) => mergeGenreOptions([...current, createdGenre]));
      selectReleaseGenre(createdGenre);
      setNewGenreName('');
      setAdminNotice(`Gênero "${createdGenre}" criado e selecionado.`);
    } catch (error) {
      reportAdminError(error, 'Não foi possível criar o gênero.');
    } finally {
      setIsCreatingGenre(false);
    }
  };

  const addTrackRow = () => {
    setReleaseForm((prev) => ({
      ...prev,
      tracks: [...prev.tracks, { title: '', duration: '3:00', explicit: false, youtube_url: '', lyrics: '', translation: '', featured_artist_ids: [], featured_artist_search: '' }],
    }));
  };

  const removeTrackRow = (index) => {
    setReleaseForm((prev) => ({
      ...prev,
      tracks: prev.tracks.filter((_, trackIndex) => trackIndex !== index),
    }));
  };

  const resetReleaseForm = () => {
    setEditingReleaseId(null);
    setNewGenreName('');
    setMusicBrainzReleaseQuery('');
    setMusicBrainzReleaseResults([]);
    setReleaseForm({
      title: '',
      artist_id: '',
      artist_name: '',
      featured_artist_ids: [],
      accent_color: '',
      cover_url: '',
      release_type: 'Album',
      release_date: '',
      genre: '',
      description: '',
      tracks: [{ title: '', duration: '3:00', explicit: false, youtube_url: '', lyrics: '', translation: '', featured_artist_ids: [], featured_artist_search: '' }],
    });
  };

  const submitRelease = async (e) => {
    e.preventDefault();
    setAdminError('');

    const validTracks = releaseForm.tracks
      .filter((track) => track.title || track.youtube_url || track.lyrics || track.translation || track.featured_artist_ids?.length)
      .map((track, index) => ({
        title: track.title || `Faixa ${index + 1}`,
        duration: track.duration || '',
        explicit: Boolean(track.explicit),
        youtube_url: track.youtube_url || '',
        lyrics: track.lyrics || '',
        translation: track.translation || '',
        featured_artist_ids: (track.featured_artist_ids || []).map(Number),
      }));

    const payload = {
      ...releaseForm,
      artist_id: releaseForm.artist_id ? Number(releaseForm.artist_id) : undefined,
      artist_name: releaseForm.artist_name || undefined,
      tracks: validTracks,
    };
    try {
      if (editingReleaseId) {
        await api.put(`/releases/${editingReleaseId}`, payload);
      } else {
        await api.post('/releases', payload);
      }

      alert(editingReleaseId ? 'Álbum atualizado com sucesso.' : 'Lançamento criado.');
      resetReleaseForm();
      refreshCatalogLists();
    } catch (error) {
      reportAdminError(error, 'Não foi possível salvar o lançamento. Confira a data e o artista.');
    }
  };

  const resetCatalog = async () => {
    const confirmed = window.confirm('Deseja zerar todos os artistas e lançamentos da plataforma? Esta ação não remove usuários.');
    if (!confirmed) return;

    setAdminError('');
    try {
      await api.post('/admin/reset-catalog');
      alert('Catálogo zerado. Você pode criar novos artistas e álbuns agora.');
      api.get('/dashboard').then((res) => setStats(res.data)).catch(console.error);
      refreshCatalogLists();
    } catch (error) {
      reportAdminError(error, 'Não foi possível zerar o catálogo. Consulte os logs do servidor.');
    }
  };

  const submitFeatured = async (e) => {
    e.preventDefault();
    setAdminError('');
    const releaseId = Number(featuredForm.release_id);
    const sortOrder = Number(featuredForm.sort_order);
    const bannerUrl = featuredForm.banner_url.trim();
    const description = featuredForm.description.trim();

    if (!Number.isSafeInteger(releaseId) || releaseId < 1) {
      setAdminError('Selecione um lançamento para destacar.');
      return;
    }
    if (!bannerUrl) {
      setAdminError('Escolha ou carregue um banner para o destaque.');
      return;
    }
    if (!description || description.length > 600) {
      setAdminError('Escreva uma descrição de até 600 caracteres para o destaque.');
      return;
    }
    if (!Number.isSafeInteger(sortOrder) || sortOrder < 1) {
      setAdminError('A ordem do destaque deve ser um número inteiro positivo.');
      return;
    }

    try {
      await api.post('/admin/featured', {
        release_id: releaseId,
        sort_order: sortOrder,
        banner_url: bannerUrl,
        description,
      });
      alert(editingFeaturedId ? 'Destaque atualizado no carrossel da página inicial.' : 'Destaque salvo no carrossel da página inicial.');
      setEditingFeaturedId(null);
      setFeaturedForm({ release_id: '', sort_order: 1, banner_url: '', description: '' });
      refreshCatalogLists();
    } catch (error) {
      reportAdminError(error, 'Não foi possível salvar o destaque. Confira o lançamento selecionado.');
    }
  };

  const handleFeaturedEdit = (featured) => {
    setAdminError('');
    setEditingFeaturedId(featured.id);
    setFeaturedForm({
      release_id: String(featured.release_id),
      sort_order: featured.sort_order,
      banner_url: featured.banner_url || '',
      description: featured.description || '',
    });
    document.getElementById('featured-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const cancelFeaturedEdit = () => {
    setEditingFeaturedId(null);
    setFeaturedForm({ release_id: '', sort_order: 1, banner_url: '', description: '' });
    setAdminError('');
  };

  const handleFeaturedDelete = async (featuredId) => {
    if (!window.confirm('Remover este banner do carrossel? O álbum continuará no catálogo.')) return;
    setAdminError('');
    try {
      await api.delete(`/admin/featured/${featuredId}`);
      setFeaturedList((current) => current.filter((item) => item.id !== featuredId));
      if (editingFeaturedId === featuredId) cancelFeaturedEdit();
    } catch (error) {
      reportAdminError(error, 'Não foi possível remover o destaque.');
    }
  };

  const handleArtistEdit = (artist) => {
    setEditingArtistId(artist.id);
    setArtistForm({
      name: artist.name || '',
      bio: artist.bio || '',
      image_url: artist.image_url || '',
      banner_url: artist.banner_url || '',
      genres: artist.genre_names || artist.genre || '',
      accent_color: artist.accent_color || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleArtistDelete = async (artistId) => {
    if (!window.confirm('Deseja excluir este artista e seus lançamentos?')) return;
    setAdminError('');
    try {
      await api.delete(`/artists/${artistId}`);
      alert('Artista removido.');
      if (editingArtistId === artistId) resetArtistForm();
      refreshCatalogLists();
      api.get('/dashboard').then((res) => setStats(res.data)).catch(console.error);
    } catch (error) {
      reportAdminError(error, 'Não foi possível excluir o artista. Consulte os logs do servidor.');
    }
  };

  const handleReleaseEdit = async (release) => {
    const detail = await api.get(`/releases/${release.id}`);
    const tracks = detail.data.tracks?.map((track) => ({
      id: track.id,
      title: track.title || '',
      duration: track.duration || '',
      explicit: Boolean(track.explicit),
      youtube_url: track.youtube_url || '',
      lyrics: track.lyrics || '',
      translation: track.translation || '',
      featured_artist_ids: (track.featured_artist_ids || track.featured_artists?.map((artist) => artist.id) || []).map(String),
      featured_artist_search: '',
    })) || [{ title: '', duration: '3:00', explicit: false, youtube_url: '', lyrics: '', translation: '', featured_artist_ids: [], featured_artist_search: '' }];

    setReleaseForm({
      title: detail.data.release.title || '',
      artist_id: detail.data.release.artist_id ? String(detail.data.release.artist_id) : '',
      artist_name: detail.data.release.artist_name || '',
      featured_artist_ids: (detail.data.release.featured_artists || []).map((artist) => String(artist.id)),
      accent_color: detail.data.release.accent_color || '',
      cover_url: detail.data.release.cover_url || '',
      release_type: detail.data.release.release_type || 'Album',
      release_date: detail.data.release.release_date || '',
      genre: detail.data.release.genre || '',
      description: detail.data.release.description || '',
      tracks,
    });
    setMusicBrainzReleaseQuery(detail.data.release.title || '');
    setMusicBrainzReleaseResults([]);
    setGenreOptions((current) => mergeGenreOptions([...current, ...splitGenreNames(detail.data.release.genre)]));
    setEditingReleaseId(release.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const releaseIdToEdit = searchParams.get('editRelease');
    if (!releaseIdToEdit || !releaseList.length) return;

    const release = releaseList.find((item) => String(item.id) === releaseIdToEdit);
    if (!release) return;

    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('editRelease');
      return next;
    }, { replace: true });
    handleReleaseEdit(release);
  }, [releaseList, searchParams, setSearchParams]);

  useEffect(() => {
    const artistIdToEdit = searchParams.get('editArtist');
    if (!artistIdToEdit) return;

    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('editArtist');
      return next;
    }, { replace: true });

    api.get(`/artists/${encodeURIComponent(artistIdToEdit)}`)
      .then((res) => handleArtistEdit({
        ...res.data.artist,
        genre_names: (res.data.genres || []).join(', '),
      }))
      .catch((error) => reportAdminError(error, 'Não foi possível carregar o artista para edição.'));
  }, [searchParams, setSearchParams]);

  const handleReleaseDelete = async (releaseId) => {
    if (!window.confirm('Deseja excluir este lançamento?')) return;
    setAdminError('');
    try {
      await api.delete(`/releases/${releaseId}`);
      alert('Lançamento removido.');
      refreshCatalogLists();
      api.get('/dashboard').then((res) => setStats(res.data)).catch(console.error);
    } catch (error) {
      reportAdminError(error, 'Não foi possível excluir o lançamento. Consulte os logs do servidor.');
    }
  };

  const handleUserSuspend = async (targetUser) => {
    if (!window.confirm(`Ocultar o perfil de ${targetUser.full_name || targetUser.username}? A pessoa poderá entrar apenas para ler o aviso e a conta poderá ser reativada.`)) return;
    setAdminError('');
    setAdminNotice('');
    try {
      await api.delete(`/admin/users/${targetUser.id}`);
      setAdminUsers((current) => current.map((item) => (
        item.id === targetUser.id ? { ...item, is_suspended: true } : item
      )));
      setAdminNotice('Perfil ocultado. A pessoa recebeu uma notificação e terá acesso restrito.');
    } catch (error) {
      reportAdminError(error, 'Não foi possível ocultar este perfil.');
    }
  };

  const handleUserRestore = async (targetUser) => {
    setAdminError('');
    setAdminNotice('');
    try {
      await api.post(`/admin/users/${targetUser.id}/restore`);
      setAdminUsers((current) => current.map((item) => (
        item.id === targetUser.id ? { ...item, is_suspended: false } : item
      )));
      setAdminNotice('Perfil reativado. A pessoa foi avisada.');
    } catch (error) {
      reportAdminError(error, 'Não foi possível reativar este perfil.');
    }
  };

  const handleUserApprove = async (targetUser) => {
    setAdminError('');
    setAdminNotice('');
    try {
      await api.post(`/admin/users/${targetUser.id}/approve`);
      setAdminUsers((current) => current.filter((item) => item.id !== targetUser.id));
      setAdminNotice(`O perfil de ${targetUser.full_name || targetUser.username} foi aprovado e recebeu uma notificação.`);
    } catch (error) {
      reportAdminError(error, 'Não foi possível aprovar este perfil.');
    }
  };

  const updateProfileApprovalSetting = async (enabled) => {
    if (!enabled && !window.confirm(
      'Desativar a aprovação manual libera imediatamente todos os perfis que estão aguardando aprovação. Deseja continuar?'
    )) {
      return;
    }

    setAdminError('');
    setAdminNotice('');
    setIsSavingProfileApproval(true);
    try {
      const { data } = await api.put('/admin/settings/profile-approval', { enabled });
      setProfileApprovalEnabled(data.enabled);
      if (!data.enabled) setAdminUsers([]);
      const approvedCount = Number(data.approved_count || 0);
      setAdminNotice(data.enabled
        ? 'Aprovação manual ativada. Novos perfis precisarão ser aprovados pelo ADM.'
        : approvedCount
          ? `Aprovação manual desativada. ${approvedCount} ${approvedCount === 1 ? 'perfil pendente foi liberado' : 'perfis pendentes foram liberados'}; as pessoas devem atualizar a página.`
          : 'Aprovação manual desativada. Novos perfis serão liberados automaticamente.');
    } catch (error) {
      reportAdminError(error, 'Não foi possível atualizar a configuração de aprovação de perfis.');
    } finally {
      setIsSavingProfileApproval(false);
    }
  };

  const handleAdminReviewDelete = async (review) => {
    if (!window.confirm(`Remover a resenha de ${review.full_name || review.username} sobre ${review.release_title}? O autor será notificado.`)) return;
    setAdminError('');
    setAdminNotice('');
    try {
      await api.delete(`/reviews/${review.id}`);
      setAdminReviews((current) => current.filter((item) => item.id !== review.id));
      setStats((current) => ({
        ...current,
        reviews: { count: Math.max(0, Number(current.reviews?.count || 0) - 1) },
      }));
      setAdminNotice('Resenha removida e seu autor foi notificado.');
    } catch (error) {
      reportAdminError(error, 'Não foi possível remover esta resenha.');
    }
  };

  const moderationSearch = normalizeGenre(moderationQuery);
  const filteredAdminUsers = adminUsers.filter((item) => (
    Number(item.is_approved)
    && (!moderationSearch || normalizeGenre(`${item.full_name || ''} ${item.username || ''} ${item.email || ''}`).includes(moderationSearch))
    && (moderationUserStatus === 'all' || (moderationUserStatus === 'suspended' ? Boolean(Number(item.is_suspended)) : !Number(item.is_suspended)))
  ));
  const filteredAdminReviews = adminReviews.filter((item) => (
    (!moderationSearch || normalizeGenre(`${item.full_name || ''} ${item.username || ''} ${item.release_title || ''} ${item.artist_name || ''} ${item.review_text || ''}`).includes(moderationSearch))
    && (moderationReviewRating === 'all' || Number(item.rating || 0) >= Number(moderationReviewRating))
  ));
  const normalizedArtistListQuery = normalizeGenre(artistListQuery);
  const filteredAdminArtists = artistList.filter((artist) => (
    (!normalizedArtistListQuery || normalizeGenre(`${artist.name} ${artist.genre_names || artist.genre}`).includes(normalizedArtistListQuery))
    && (artistListGenre === 'Todos' || splitGenreNames(artist.genre_names || artist.genre).map(normalizeGenre).includes(normalizeGenre(artistListGenre)))
  ));
  const normalizedReleaseListQuery = normalizeGenre(releaseListQuery);
  const filteredAdminReleases = releaseList.filter((release) => (
    (!normalizedReleaseListQuery || normalizeGenre(`${release.title} ${release.artist_name}`).includes(normalizedReleaseListQuery))
    && (releaseListType === 'Todos' || release.release_type === releaseListType)
  ));
  const normalizedFeaturedListQuery = normalizeGenre(featuredListQuery);
  const filteredFeaturedList = featuredList.filter((featured) => (
    !normalizedFeaturedListQuery
    || normalizeGenre(`${featured.title} ${featured.artist_name} ${featured.description}`).includes(normalizedFeaturedListQuery)
  ));
  const selectedReleaseGenres = splitGenreNames(releaseForm.genre).map(normalizeGenre);

  return (
    <div className="content-stack">
      <div className="section-header"><h2>Painel administrativo</h2></div>
      {adminError && <p className="error-text" role="alert">{adminError}</p>}
      {adminNotice && <p className="admin-notice" role="status">{adminNotice}</p>}

      <div className="stats-grid">
        <div className="stat-card glass-panel"><span>Artistas</span><strong>{stats.artists?.count || 0}</strong></div>
        <div className="stat-card glass-panel"><span>Lançamentos</span><strong>{stats.releases?.count || 0}</strong></div>
        <div className="stat-card glass-panel"><span>Usuários</span><strong>{stats.users?.count || 0}</strong></div>
        <div className="stat-card glass-panel"><span>Avaliações</span><strong>{stats.reviews?.count || 0}</strong></div>
      </div>

      <nav className="admin-section-nav" aria-label="Seções administrativas">
        {[
          { id: 'catalog', label: 'Catálogo', description: 'Artistas e lançamentos' },
          { id: 'homepage', label: 'Destaques', description: 'Carrossel da página inicial' },
          { id: 'approvals', label: 'Aprovações', description: 'Perfis aguardando revisão' },
          { id: 'moderation', label: 'Moderação', description: 'Perfis e resenhas' },
        ].map((section) => (
          <button
            key={section.id}
            id={`admin-tab-${section.id}`}
            type="button"
            aria-pressed={activeAdminSection === section.id}
            className={`admin-section-tab${activeAdminSection === section.id ? ' is-active' : ''}`}
            onClick={() => {
              setActiveAdminSection(section.id);
              setAdminError('');
              setAdminNotice('');
            }}
          >
            <strong>{section.label}</strong>
            <span>{section.description}</span>
          </button>
        ))}
      </nav>

      {activeAdminSection === 'catalog' && (
        <section aria-labelledby="admin-tab-catalog" className="admin-section">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">Gerenciar conteúdo</span>
              <h3>Catálogo musical</h3>
              <p>Cadastre artistas e organize seus álbuns, EPs e singles.</p>
            </div>
          </div>

          <div className="admin-stack">
        <form className="admin-form glass-panel" onSubmit={submitArtist}>
          <div className="admin-form-header">
            <div>
              <h3>{editingArtistId ? 'Editar artista' : 'Criar artista'}</h3>
              <span>{editingArtistId ? 'Atualize o perfil e a identidade visual' : 'Perfil e identidade visual'}</span>
            </div>
            {editingArtistId && (
              <div className="admin-form-header-actions">
                <button type="button" className="ghost-btn compact-btn" onClick={resetArtistForm}>
                  Cancelar edição
                </button>
                <button type="button" className="ghost-btn secondary-btn" onClick={() => handleArtistDelete(editingArtistId)}>
                  Excluir artista
                </button>
              </div>
            )}
          </div>
          <input
            placeholder="Nome do artista"
            value={artistForm.name}
            onChange={(e) => {
              setArtistForm({ ...artistForm, name: e.target.value });
              setMusicBrainzArtistResults([]);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void searchMusicBrainzArtists();
              }
            }}
          />
          <div className="musicbrainz-search">
            <p>Busque o catálogo do MusicBrainz para preencher nome e gêneros. Biografia e imagens são mantidas para edição manual.</p>
            <button type="button" className="secondary-btn compact-btn" disabled={isSearchingMusicBrainzArtists} onClick={searchMusicBrainzArtists}>
              {isSearchingMusicBrainzArtists ? 'Buscando artistas…' : 'Buscar artista no MusicBrainz'}
            </button>
            {!!musicBrainzArtistResults.length && (
              <div className="musicbrainz-results" aria-label="Resultados de artistas do MusicBrainz">
                {musicBrainzArtistResults.map((artist) => (
                  <div className="musicbrainz-result" key={artist.id}>
                    <div>
                      <strong>{artist.name}</strong>
                      <small>{[artist.type, artist.country, artist.disambiguation].filter(Boolean).join(' · ') || 'Sem detalhes adicionais'}</small>
                      {!!artist.genres?.length && <small>Gêneros: {artist.genres.join(', ')}</small>}
                    </div>
                    <div className="musicbrainz-result-actions">
                      <a href={`https://musicbrainz.org/artist/${artist.id}`} target="_blank" rel="noreferrer">MusicBrainz</a>
                      <button
                        type="button"
                        className="ghost-btn compact-btn"
                        onClick={() => {
                          setArtistForm((current) => ({
                            ...current,
                            name: artist.name,
                            genres: artist.genres?.length ? artist.genres.join(', ') : current.genres,
                          }));
                          setMusicBrainzArtistResults([]);
                          setAdminNotice('Dados do artista importados. Confira se é o artista correto e complete a biografia e as imagens do site.');
                        }}
                      >
                        Usar dados
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <textarea placeholder="Biografia" value={artistForm.bio} onChange={(e) => setArtistForm({ ...artistForm, bio: e.target.value })} />
          <div className="upload-grid">
            <ImageUploadField
              label="Foto do artista"
              value={artistForm.image_url}
              onChange={(value) => setArtistForm({ ...artistForm, image_url: value })}
              placeholder="https://..."
              cropAspectRatio={1}
              onImageUpload={uploadImage}
              onUploadStateChange={(uploading) => setArtistImageUploads((count) => count + (uploading ? 1 : -1))}
            />
            <ImageUploadField
              label="Banner do artista"
              value={artistForm.banner_url}
              onChange={(value) => setArtistForm({ ...artistForm, banner_url: value })}
              placeholder="https://..."
              cropAspectRatio={3}
              hint="JPG, PNG, GIF ou WebP de até 10 MB. Você também pode informar uma URL."
              onImageUpload={uploadImage}
              onUploadStateChange={(uploading) => setArtistImageUploads((count) => count + (uploading ? 1 : -1))}
            />
          </div>
          <input placeholder="Gêneros, separados por vírgula" value={artistForm.genres} onChange={(e) => setArtistForm({ ...artistForm, genres: e.target.value })} />
          <AccentPicker
            label="Cor temática do artista"
            value={artistForm.accent_color}
            onChange={(color) => setArtistForm((prev) => ({ ...prev, accent_color: color }))}
          />
          <button type="submit" className="primary-btn" disabled={artistImageUploads > 0}>{editingArtistId ? 'Salvar alterações' : 'Criar artista'}</button>
        </form>

        <form className="admin-form glass-panel" onSubmit={submitRelease}>
          <div className="admin-form-header release-form-header">
            <div>
              <h3>{editingReleaseId ? 'Editar álbum' : 'Criar álbum'}</h3>
              <span>{editingReleaseId ? 'Atualize os dados e faixas do lançamento' : 'Álbum, EP ou single'}</span>
            </div>
            {editingReleaseId && (
              <button type="button" className="ghost-btn compact-btn" onClick={resetReleaseForm}>
                Cancelar edição
              </button>
            )}
          </div>
          <input
            placeholder="Título do lançamento"
            value={releaseForm.title}
            onChange={(e) => {
              setReleaseForm({ ...releaseForm, title: e.target.value });
              setMusicBrainzReleaseQuery(e.target.value);
              setMusicBrainzReleaseResults([]);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void searchMusicBrainzReleases();
              }
            }}
          />
          <select
            aria-label="Artista do lançamento"
            required
            value={releaseForm.artist_id}
            onChange={(e) => {
              const selectedArtist = artistList.find((artist) => String(artist.id) === e.target.value);
              setReleaseForm({
                ...releaseForm,
                artist_id: e.target.value,
                artist_name: selectedArtist?.name || '',
              });
              setMusicBrainzReleaseResults([]);
            }}
          >
            <option value="">{artistList.length ? 'Selecione um artista cadastrado' : 'Cadastre um artista primeiro'}</option>
            {artistList.map((artist) => (
              <option key={artist.id} value={artist.id}>{artist.name}</option>
            ))}
          </select>
          {!artistList.length && <p className="image-drop-hint">Crie um artista no formulário acima para vinculá-lo a este lançamento.</p>}
          <div className="musicbrainz-search">
            <input
              aria-label="Título para buscar no MusicBrainz"
              placeholder="Buscar lançamento por título no MusicBrainz"
              value={musicBrainzReleaseQuery}
              onChange={(event) => {
                setMusicBrainzReleaseQuery(event.target.value);
                setMusicBrainzReleaseResults([]);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void searchMusicBrainzReleases();
                }
              }}
            />
            <button
              type="button"
              className="secondary-btn compact-btn"
              disabled={isSearchingMusicBrainzReleases || !releaseForm.artist_id}
              onClick={searchMusicBrainzReleases}
            >
              {isSearchingMusicBrainzReleases ? 'Buscando lançamentos…' : 'Buscar lançamento no MusicBrainz'}
            </button>
            {!!musicBrainzReleaseResults.length && (
              <div className="musicbrainz-results" aria-label="Resultados de lançamentos do MusicBrainz">
                {musicBrainzReleaseResults.map((release) => (
                  <div className="musicbrainz-result" key={release.id}>
                    <div>
                      <strong>{release.title}</strong>
                      <small>{[release.artist, release.type, release.date].filter(Boolean).join(' · ') || 'Sem detalhes adicionais'}</small>
                      {!!release.genres?.length && <small>Gêneros: {release.genres.join(', ')}</small>}
                    </div>
                    <div className="musicbrainz-result-actions">
                      <a href={`https://musicbrainz.org/release-group/${release.id}`} target="_blank" rel="noreferrer">MusicBrainz</a>
                      <button
                        type="button"
                        className="ghost-btn compact-btn"
                        disabled={Boolean(loadingMusicBrainzReleaseId)}
                        onClick={() => importMusicBrainzRelease(release)}
                      >
                        {loadingMusicBrainzReleaseId === release.id ? 'Importando…' : 'Usar dados e faixas'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <small className="musicbrainz-attribution">Dados catalográficos fornecidos pelo <a href="https://musicbrainz.org/" target="_blank" rel="noreferrer">MusicBrainz</a>; capas podem vir do <a href="https://coverartarchive.org/" target="_blank" rel="noreferrer">Cover Art Archive</a>. Revise antes de salvar.</small>
          </div>
          <ImageUploadField
            label="Capa do lançamento"
            value={releaseForm.cover_url}
            onChange={(value) => setReleaseForm({ ...releaseForm, cover_url: value })}
            placeholder="https://..."
            cropAspectRatio={1}
            onImageUpload={uploadImage}
            onUploadStateChange={setIsReleaseCoverUploading}
          />
          <AccentPicker
            label="Cor temática do lançamento"
            value={releaseForm.accent_color}
            onChange={(color) => setReleaseForm((current) => ({ ...current, accent_color: color }))}
          />
          <select value={releaseForm.release_type} onChange={(e) => setReleaseForm({ ...releaseForm, release_type: e.target.value })}>
            <option>Album</option>
            <option>EP</option>
            <option>Single</option>
          </select>
          <input type="date" value={releaseForm.release_date} onChange={(e) => setReleaseForm({ ...releaseForm, release_date: e.target.value })} />
          <div className="release-genre-picker">
            <div className="release-genre-heading">
              <strong>Gêneros musicais</strong>
              <span>Selecione um ou mais</span>
            </div>
            <div className="release-genre-tags" role="group" aria-label="Gêneros musicais">
              {genreOptions.map((genre) => (
                <button
                  type="button"
                  className={`release-genre-tag${selectedReleaseGenres.includes(normalizeGenre(genre)) ? ' is-selected' : ''}`}
                  key={genre}
                  aria-pressed={selectedReleaseGenres.includes(normalizeGenre(genre))}
                  onClick={() => toggleReleaseGenre(genre)}
                >
                  {genre}
                </button>
              ))}
            </div>
            <div className="release-genre-create">
              <input
                aria-label="Nome do novo gênero"
                placeholder="Nome do novo gênero"
                value={newGenreName}
                onChange={(event) => setNewGenreName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void createReleaseGenre();
                  }
                }}
              />
              <button
                type="button"
                className="secondary-btn compact-btn"
                disabled={!newGenreName.trim() || isCreatingGenre}
                onClick={createReleaseGenre}
              >
                {isCreatingGenre ? 'Criando…' : '+ Criar tag'}
              </button>
            </div>
          </div>
          <textarea placeholder="Descrição" value={releaseForm.description} onChange={(e) => setReleaseForm({ ...releaseForm, description: e.target.value })} />

          <div className="track-editor">
            <div className="track-editor-header">
              <div>
                <h4>Faixas do álbum</h4>
                <p>Edite os dados principais e expanda os detalhes quando precisar.</p>
              </div>
              <button type="button" className="secondary-btn compact-btn" onClick={addTrackRow}>+ Adicionar faixa</button>
            </div>
            {releaseForm.tracks.map((track, index) => {
              const searchQuery = (track.featured_artist_search || '').trim().toLocaleLowerCase();
              const selectedArtistIds = new Set((track.featured_artist_ids || []).map(String));
              const selectedArtists = artistList.filter((artist) => selectedArtistIds.has(String(artist.id)));
              const matchingArtists = searchQuery
                ? artistList.filter((artist) => (
                  String(artist.id) !== String(releaseForm.artist_id)
                  && !selectedArtistIds.has(String(artist.id))
                  && artist.name.toLocaleLowerCase().includes(searchQuery)
                )).slice(0, 8)
                : [];
              return (
              <div key={track.id ? `track-${track.id}` : `draft-${index}`} className="track-row track-editor-card glass-panel">
                <div className="track-editor-card-heading">
                  <span className="track-editor-number">{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <strong>Faixa {index + 1}</strong>
                    <small>{track.title || 'Adicione o título da música'}</small>
                  </div>
                  {releaseForm.tracks.length > 1 && (
                    <button type="button" className="ghost-btn compact-btn track-editor-remove" onClick={() => removeTrackRow(index)}>
                      Remover
                    </button>
                  )}
                </div>

                <div className="track-editor-main-grid">
                  <input aria-label={`Nome da faixa ${index + 1}`} value={track.title} onChange={(e) => updateTrack(index, 'title', e.target.value)} placeholder="Nome da faixa" />
                  <input aria-label={`Duração da faixa ${index + 1}`} value={track.duration} onChange={(e) => updateTrack(index, 'duration', e.target.value)} placeholder="Duração (ex.: 3:42)" />
                  <label className="check-inline">
                    <input type="checkbox" checked={track.explicit} onChange={(e) => updateTrack(index, 'explicit', e.target.checked)} />
                    Explícita
                  </label>
                </div>

                <details className="track-editor-details">
                  <summary>Feat, letra, tradução e link do YouTube</summary>
                  <div className="track-editor-extra">
                    <fieldset className="track-featured-editor">
                      <legend>Artistas convidados (feat.)</legend>
                      <input
                        type="search"
                        value={track.featured_artist_search || ''}
                        onChange={(event) => updateTrack(index, 'featured_artist_search', event.target.value)}
                        placeholder="Buscar artista cadastrado"
                        aria-label={`Buscar artista feat da faixa ${index + 1}`}
                      />
                      {matchingArtists.length > 0 && (
                        <div className="track-featured-search-results" aria-label="Resultados da busca de artistas">
                          {matchingArtists.map((artist) => (
                            <button
                              key={artist.id}
                              type="button"
                              className="track-featured-search-result"
                              onClick={() => addTrackFeaturedArtist(index, artist)}
                            >
                              {artist.name}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchQuery && matchingArtists.length === 0 && (
                        <small className="track-featured-empty">Nenhum outro artista cadastrado encontrado.</small>
                      )}
                      {selectedArtists.length > 0 && (
                        <div className="track-featured-selected">
                          {selectedArtists.map((artist) => (
                            <button
                              key={artist.id}
                              type="button"
                              className="track-featured-chip"
                              onClick={() => removeTrackFeaturedArtist(index, artist.id)}
                              aria-label={`Remover ${artist.name} dos feats da faixa`}
                              title={`Remover ${artist.name}`}
                            >
                              {artist.name} <span aria-hidden="true">×</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </fieldset>
                    <input aria-label={`Link do YouTube da faixa ${index + 1}`} value={track.youtube_url} onChange={(e) => updateTrack(index, 'youtube_url', e.target.value)} placeholder="Link do YouTube" />
                    <div className="track-editor-lyrics-actions">
                      <label className="track-editor-language-select">
                        Idioma original
                        <select
                          value={lyricsTranslationSource}
                          onChange={(event) => setLyricsTranslationSource(event.target.value)}
                          aria-label="Idioma original da letra"
                        >
                          <option value="auto">Detectar automaticamente</option>
                          <option value="en">Inglês</option>
                          <option value="es">Espanhol</option>
                          <option value="fr">Francês</option>
                          <option value="it">Italiano</option>
                          <option value="de">Alemão</option>
                          <option value="ja">Japonês</option>
                          <option value="ko">Coreano</option>
                          <option value="ru">Russo</option>
                          <option value="pt">Português</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        className="ghost-btn compact-btn"
                        onClick={() => searchTrackLyrics(index)}
                        disabled={loadingLyricsTrackIndexes.includes(index)}
                      >
                        {loadingLyricsTrackIndexes.includes(index) ? 'Buscando…' : 'Buscar letra'}
                      </button>
                      <button
                        type="button"
                        className="ghost-btn compact-btn"
                        onClick={() => translateTrackLyrics(index)}
                        disabled={loadingLyricsTrackIndexes.includes(index)}
                      >
                        {loadingLyricsTrackIndexes.includes(index) ? 'Traduzindo…' : 'Traduzir para pt-BR'}
                      </button>
                    </div>
                    <div className="track-editor-lyrics-grid">
                      <label className="track-editor-lyrics-field">
                        <span>Letra original</span>
                        <div className="track-editor-case-actions" role="group" aria-label="Converter letra original">
                          <button
                            type="button"
                            className="ghost-btn compact-btn"
                            onClick={() => updateTrack(index, 'lyrics', track.lyrics.toLocaleUpperCase('pt-BR'))}
                            disabled={!track.lyrics}
                            aria-label="Converter letra original para maiúsculas"
                          >
                            MAIÚSCULAS
                          </button>
                          <button
                            type="button"
                            className="ghost-btn compact-btn"
                            onClick={() => updateTrack(index, 'lyrics', track.lyrics.toLocaleLowerCase('pt-BR'))}
                            disabled={!track.lyrics}
                            aria-label="Converter letra original para minúsculas"
                          >
                            minúsculas
                          </button>
                        </div>
                        <textarea value={track.lyrics} onChange={(e) => updateTrack(index, 'lyrics', e.target.value)} placeholder="Cole a letra aqui" rows="4" />
                      </label>
                      <label className="track-editor-lyrics-field">
                        <span>Tradução</span>
                        <div className="track-editor-case-actions" role="group" aria-label="Converter tradução">
                          <button
                            type="button"
                            className="ghost-btn compact-btn"
                            onClick={() => updateTrack(index, 'translation', track.translation.toLocaleUpperCase('pt-BR'))}
                            disabled={!track.translation}
                            aria-label="Converter tradução para maiúsculas"
                          >
                            MAIÚSCULAS
                          </button>
                          <button
                            type="button"
                            className="ghost-btn compact-btn"
                            onClick={() => updateTrack(index, 'translation', track.translation.toLocaleLowerCase('pt-BR'))}
                            disabled={!track.translation}
                            aria-label="Converter tradução para minúsculas"
                          >
                            minúsculas
                          </button>
                        </div>
                        <textarea value={track.translation} onChange={(e) => updateTrack(index, 'translation', e.target.value)} placeholder="Cole a tradução aqui" rows="4" />
                      </label>
                    </div>
                  </div>
                </details>
              </div>
              );
            })}
          </div>

          <button type="submit" className="primary-btn" disabled={isReleaseCoverUploading}>{editingReleaseId ? 'Salvar alterações' : 'Criar lançamento'}</button>
        </form>
          </div>

          <div className="admin-listing-panel glass-panel">
            <div className="section-header compact"><h3>Artistas cadastrados <span className="admin-count">{filteredAdminArtists.length}/{artistList.length}</span></h3></div>
            <div className="listing-filters">
              <input
                type="search"
                value={artistListQuery}
                onChange={(event) => setArtistListQuery(event.target.value)}
                placeholder="Buscar artista ou gênero"
                aria-label="Buscar artistas cadastrados"
              />
              <select aria-label="Filtrar artistas cadastrados por gênero" value={artistListGenre} onChange={(event) => setArtistListGenre(event.target.value)}>
                <option>Todos</option>
                {genreOptions.map((genre) => <option key={genre}>{genre}</option>)}
              </select>
            </div>
            <div className="admin-list-grid">
              {filteredAdminArtists.map((artist) => (
                <div key={artist.id} className="admin-list-item">
                  <img src={artist.image_url || artist.banner_url || getArtistFallbackImage(artist)} onError={(event) => handleImageError(event, getArtistFallbackImage(artist))} alt="" />
                  <div className="admin-list-copy">
                    <strong>{artist.name}</strong>
                    <small>{artist.genre_names || artist.genre || 'Sem gênero'}</small>
                  </div>
                  <div className="admin-list-actions">
                    <button type="button" className="secondary-btn compact-btn" onClick={() => handleArtistEdit(artist)}>Editar</button>
                    <button type="button" className="danger-btn compact-btn" onClick={() => handleArtistDelete(artist.id)}>Excluir</button>
                  </div>
                </div>
              ))}
              {!filteredAdminArtists.length && <p className="admin-empty-state">{artistList.length ? 'Nenhum artista corresponde aos filtros.' : 'Nenhum artista cadastrado ainda.'}</p>}
            </div>
          </div>

          <div className="admin-listing-panel glass-panel">
            <div className="section-header compact"><h3>Lançamentos cadastrados <span className="admin-count">{filteredAdminReleases.length}/{releaseList.length}</span></h3></div>
            <div className="listing-filters">
              <input
                type="search"
                value={releaseListQuery}
                onChange={(event) => setReleaseListQuery(event.target.value)}
                placeholder="Buscar por álbum ou artista"
                aria-label="Buscar lançamentos cadastrados"
              />
              <select aria-label="Filtrar lançamentos cadastrados por tipo" value={releaseListType} onChange={(event) => setReleaseListType(event.target.value)}>
                <option>Todos</option>
                <option>Album</option>
                <option>EP</option>
                <option>Single</option>
              </select>
            </div>
            <div className="admin-list-grid">
              {filteredAdminReleases.map((release) => (
                <div key={release.id} className="admin-list-item">
                  <img src={release.cover_url || getReleaseFallbackImage(release)} onError={(event) => handleImageError(event, getReleaseFallbackImage(release))} alt="" />
                  <div className="admin-list-copy">
                    <strong>{release.title}</strong>
                    <small>{[release.artist_name, ...(release.featured_artists || []).map((artist) => artist.name)].filter(Boolean).join(' feat. ')} · {release.release_type}</small>
                  </div>
                  <div className="admin-list-actions">
                    <button type="button" className="secondary-btn compact-btn" onClick={() => handleReleaseEdit(release)}>Editar</button>
                    <button type="button" className="danger-btn compact-btn" onClick={() => handleReleaseDelete(release.id)}>Excluir</button>
                  </div>
                </div>
              ))}
              {!filteredAdminReleases.length && <p className="admin-empty-state">{releaseList.length ? 'Nenhum lançamento corresponde aos filtros.' : 'Nenhum lançamento cadastrado ainda.'}</p>}
            </div>
          </div>
        </section>
      )}

      {activeAdminSection === 'homepage' && (
        <section aria-labelledby="admin-tab-homepage" className="admin-section">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">Vitrine da comunidade</span>
              <h3>Carrossel da página inicial</h3>
              <p>Escolha os lançamentos, banners, descrições e a ordem em que aparecem.</p>
            </div>
          </div>
          <div className="admin-stack">
        <form id="featured-form" className={`admin-form glass-panel${editingFeaturedId ? ' is-editing-featured' : ''}`} onSubmit={submitFeatured}>
          <div className="admin-form-header">
            <div>
              <h3>{editingFeaturedId ? 'Editar destaque' : 'Criar destaque'}</h3>
              <span>{editingFeaturedId ? 'Atualize o banner, a descrição ou a posição deste slide.' : 'Adicione um álbum ao carrossel da página inicial.'}</span>
            </div>
          </div>
          <select
            required
            aria-label="Lançamento do destaque"
            disabled={editingFeaturedId !== null}
            value={featuredForm.release_id}
            onChange={(e) => setFeaturedForm({ ...featuredForm, release_id: e.target.value })}
          >
            <option value="">Selecione um lançamento</option>
            {releaseList.map((release) => (
              <option key={release.id} value={release.id}>{release.title} • {release.artist_name}</option>
            ))}
          </select>
          <ImageUploadField
            label="Banner do destaque"
            value={featuredForm.banner_url}
            onChange={(value) => setFeaturedForm({ ...featuredForm, banner_url: value })}
            placeholder="https://..."
            cropAspectRatio={2.4}
            hint="Escolha uma imagem horizontal ou informe uma URL."
            onImageUpload={uploadImage}
            onUploadStateChange={setIsFeaturedBannerUploading}
          />
          <textarea
            required
            maxLength={600}
            rows="4"
            value={featuredForm.description}
            onChange={(e) => setFeaturedForm({ ...featuredForm, description: e.target.value })}
            placeholder="Escreva uma descrição convidativa para este álbum"
          />
          <input
            type="number"
            min="1"
            step="1"
            required
            value={featuredForm.sort_order}
            onChange={(e) => setFeaturedForm({ ...featuredForm, sort_order: e.target.value })}
            placeholder="Ordem no carrossel"
          />
          <button type="submit" className="primary-btn" disabled={isFeaturedBannerUploading}>
            {isFeaturedBannerUploading ? 'Enviando banner…' : editingFeaturedId ? 'Salvar alterações' : 'Salvar destaque'}
          </button>
          {editingFeaturedId && (
            <button type="button" className="secondary-btn" onClick={cancelFeaturedEdit}>Cancelar edição</button>
          )}
        </form>
          </div>
          <div className="admin-listing-panel glass-panel">
        <div className="section-header compact">
          <div>
            <h3>Destaques do carrossel <span className="admin-count">{filteredFeaturedList.length}/{featuredList.length}</span></h3>
            <p>Adicione outros álbuns no formulário acima; cada lançamento vira um slide.</p>
          </div>
        </div>
        <div className="listing-filters">
          <input
            type="search"
            value={featuredListQuery}
            onChange={(event) => setFeaturedListQuery(event.target.value)}
            placeholder="Buscar por álbum, artista ou descrição"
            aria-label="Buscar destaques do carrossel"
          />
        </div>
        <div className="admin-list-grid">
          {filteredFeaturedList.map((featured) => (
            <div key={featured.id} className="admin-list-item featured-admin-list-item">
              <img
                src={featured.banner_url || featured.cover_url || getReleaseFallbackImage(featured)}
                onError={(event) => handleImageError(event, featured.cover_url || getReleaseFallbackImage(featured))}
                alt=""
              />
              <div className="featured-admin-copy">
                <strong>{featured.title}</strong>
                <small>{featured.artist_name} · posição {featured.sort_order}</small>
                <p>{featured.description || 'Sem descrição'}</p>
              </div>
              <div className="admin-list-actions">
                <button type="button" className="secondary-btn compact-btn" onClick={() => handleFeaturedEdit(featured)}>
                  Editar banner
                </button>
                <button type="button" className="danger-btn compact-btn" onClick={() => handleFeaturedDelete(featured.id)}>
                  Remover banner
                </button>
              </div>
            </div>
          ))}
          {!filteredFeaturedList.length && <p className="admin-empty-state">{featuredList.length ? 'Nenhum destaque corresponde à busca.' : 'Nenhum destaque publicado ainda. Use o formulário acima para criar o primeiro.'}</p>}
        </div>
          </div>
        </section>
      )}

      {activeAdminSection === 'approvals' && (
        <section aria-labelledby="admin-tab-approvals" className="admin-section">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">Revisão de contas</span>
              <h3>Aprovação de novos perfis</h3>
              <p>Escolha se novos cadastros precisam de liberação manual para interagir na plataforma.</p>
            </div>
          </div>
          <div className="approval-setting-card glass-panel">
            <div className="approval-setting-copy">
              <strong>Exigir aprovação do ADM</strong>
              <p>
                {profileApprovalEnabled === null
                  ? 'Carregando a configuração de aprovação.'
                  : profileApprovalEnabled
                    ? 'Novas contas poderão navegar, mas precisarão ser aprovadas para interagir.'
                    : 'Novas contas serão aprovadas automaticamente após o cadastro.'}
              </p>
            </div>
            <label className="approval-setting-toggle">
              <input
                type="checkbox"
                role="switch"
                checked={profileApprovalEnabled === true}
                disabled={isLoadingProfileApproval || isSavingProfileApproval || profileApprovalEnabled === null}
                onChange={(event) => updateProfileApprovalSetting(event.target.checked)}
              />
              <span>
                {isLoadingProfileApproval
                  ? 'Carregando…'
                  : isSavingProfileApproval
                    ? 'Salvando…'
                    : profileApprovalEnabled === null
                      ? 'Indisponível'
                      : profileApprovalEnabled
                        ? 'Ativada'
                        : 'Desativada'}
              </span>
            </label>
          </div>
          <div className="admin-listing-panel glass-panel">
            <div className="admin-list-grid">
              {isLoadingModeration && <p className="admin-empty-state">Carregando perfis pendentes…</p>}
              {!isLoadingModeration && adminUsers.map((adminUser) => (
                <article key={adminUser.id} className="admin-list-item approval-user">
                  <img
                    className="approval-user-avatar"
                    src={adminUser.avatar_url || imagePlaceholder}
                    onError={(event) => handleImageError(event, imagePlaceholder)}
                    alt=""
                  />
                  <div className="admin-list-copy">
                    <strong>{adminUser.full_name || adminUser.username}</strong>
                    <small>@{adminUser.username} · {adminUser.email}</small>
                    <p>{adminUser.bio || 'Sem biografia cadastrada.'}</p>
                    <small>Cadastro: <time dateTime={getDateTimeAttribute(adminUser.created_at)}>{formatDate(adminUser.created_at)}</time></small>
                  </div>
                  <div className="admin-list-actions">
                    <Link to={`/profile/${adminUser.id}`} className="secondary-btn compact-btn">Ver perfil</Link>
                    <button type="button" className="primary-btn compact-btn" onClick={() => handleUserApprove(adminUser)}>
                      Aprovar perfil
                    </button>
                  </div>
                </article>
              ))}
              {!isLoadingModeration && !adminUsers.length && (
                <p className="admin-empty-state">Não há perfis aguardando aprovação.</p>
              )}
            </div>
          </div>
        </section>
      )}

      {activeAdminSection === 'moderation' && (
        <section aria-labelledby="admin-tab-moderation" className="admin-section">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">Segurança e comunidade</span>
              <h3>Moderação</h3>
              <p>Oculte e restaure perfis ou remova resenhas. As pessoas afetadas recebem um aviso no app.</p>
            </div>
          </div>
          <label className="admin-moderation-search">
            <span>Buscar por pessoa, álbum ou conteúdo</span>
            <input
              type="search"
              value={moderationQuery}
              onChange={(event) => setModerationQuery(event.target.value)}
              placeholder="Digite um nome, e-mail, álbum ou trecho da resenha"
            />
          </label>
          <div className="admin-moderation-grid">
            <div className="admin-listing-panel glass-panel">
              <div className="section-header compact">
                <h3>Perfis <span className="admin-count">{filteredAdminUsers.length}</span></h3>
              </div>
              <div className="listing-filters">
                <select aria-label="Filtrar perfis por status" value={moderationUserStatus} onChange={(event) => setModerationUserStatus(event.target.value)}>
                  <option value="all">Todos os perfis</option>
                  <option value="active">Perfis ativos</option>
                  <option value="suspended">Perfis ocultos</option>
                </select>
              </div>
              <div className="admin-list-grid">
                {isLoadingModeration && <p className="admin-empty-state">Carregando perfis…</p>}
                {!isLoadingModeration && filteredAdminUsers.map((adminUser) => (
                  <div key={adminUser.id} className={`admin-list-item moderation-user${adminUser.is_suspended ? ' is-suspended' : ''}`}>
                    <div className="moderation-avatar" aria-hidden="true">
                      {(adminUser.full_name || adminUser.username || '?').slice(0, 1).toLocaleUpperCase()}
                    </div>
                    <div className="admin-list-copy">
                      <strong>{adminUser.full_name || adminUser.username}</strong>
                      <small>@{adminUser.username} · {adminUser.email}</small>
                      <span className={`moderation-status${adminUser.is_suspended ? ' is-suspended' : ''}`}>
                        {adminUser.is_suspended ? 'Perfil oculto' : 'Perfil ativo'}
                      </span>
                    </div>
                    {adminUser.is_suspended ? (
                      <button type="button" className="secondary-btn compact-btn" onClick={() => handleUserRestore(adminUser)}>Reativar</button>
                    ) : (
                      <button type="button" className="danger-btn compact-btn" onClick={() => handleUserSuspend(adminUser)}>Ocultar perfil</button>
                    )}
                  </div>
                ))}
                {!isLoadingModeration && !filteredAdminUsers.length && <p className="admin-empty-state">Nenhum perfil corresponde à busca.</p>}
              </div>
            </div>

            <div className="admin-listing-panel glass-panel">
              <div className="section-header compact">
                <h3>Resenhas <span className="admin-count">{filteredAdminReviews.length}</span></h3>
              </div>
              <div className="listing-filters">
                <select aria-label="Filtrar resenhas por nota" value={moderationReviewRating} onChange={(event) => setModerationReviewRating(event.target.value)}>
                  <option value="all">Todas as notas</option>
                  <option value="8">Nota 8 ou mais</option>
                  <option value="5">Nota 5 ou mais</option>
                </select>
              </div>
              <div className="admin-list-grid">
                {isLoadingModeration && <p className="admin-empty-state">Carregando resenhas…</p>}
                {!isLoadingModeration && filteredAdminReviews.map((review) => (
                  <article key={review.id} className="admin-list-item moderation-review">
                    {review.release_cover ? <img src={review.release_cover} alt="" /> : <div className="moderation-avatar">♪</div>}
                    <div className="admin-list-copy">
                      <strong>{review.release_title} · {review.artist_name}</strong>
                      <small>{review.full_name || review.username} · nota {review.rating}/10</small>
                      <p>{review.review_text || 'Resenha sem texto'}</p>
                      {review.gif_url && <img className="moderation-review-gif" src={review.gif_url} alt="GIF anexado à resenha" />}
                    </div>
                    <button type="button" className="danger-btn compact-btn" onClick={() => handleAdminReviewDelete(review)}>Remover resenha</button>
                  </article>
                ))}
                {!isLoadingModeration && !filteredAdminReviews.length && <p className="admin-empty-state">Nenhuma resenha corresponde à busca.</p>}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function RatingBadge({ value }) {
  const color = value >= 8 ? 'green' : value >= 6 ? 'orange' : 'red';
  return <span className={`rating-badge ${color}`}>{value || 0}</span>;
}
