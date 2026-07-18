import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getDatabase, ref, get, set, update, onValue } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAorBUIUx1PmKxK_ourlmDOL7cRpXZkhd4',
  authDomain: 'ytclone-sanjay.firebaseapp.com',
  databaseURL: 'https://ytclone-sanjay-default-rtdb.firebaseio.com',
  projectId: 'ytclone-sanjay',
  storageBucket: 'ytclone-sanjay.firebasestorage.app',
  messagingSenderId: '750076604168',
  appId: '1:750076604168:web:dd070609baa7dc460806bd'
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const userId = 'demoUser';

// application state (Firebase is the single source of truth)
const state = {
  categories: [],
  videos: [],
  channels: [],
  comments: {},
  likes: {},
  views: {},
  history: [],
  watchLater: [],
  likedVideos: [],
  subscriptions: [],
  settings: {},
  searchHistory: [],
  recentSearches: [],
  loading: true,
  error: null,
  currentView: 'home',
  currentCategory: 'All',
  searchTerm: '',
  currentVideo: null,
  offline: false,
  descriptionExpanded: false
};

// DOM element references - populated on DOMContentLoaded
let elements = {};

function applyTheme(theme) {
  if (theme === 'dark') document.body.classList.add('dark'); else document.body.classList.remove('dark');
  const toggle = document.getElementById('themeToggle');
  if (!toggle) return;
  const icon = toggle.querySelector('iconify-icon');
  if (icon) icon.setAttribute('icon', theme === 'dark' ? 'mdi:weather-night' : 'mdi:white-balance-sunny');
}

function loadTheme() {
  return localStorage.getItem('youtube-clone-theme') || 'light';
}

function persistTheme(theme) {
  localStorage.setItem('youtube-clone-theme', theme);
  update(ref(db, `settings/${userId}`), { theme });
}

function normalizeMediaUrl(url, mediaType) {
  const source = String(url || '').trim();
  if (!source) return source;

  const isDrive = /(?:https?:\/\/)?drive\.google\.com/i.test(source);
  if (!isDrive) return source;

  if (mediaType === 'video' && /\/file\/d\/[^\/\?#]+\/preview(?:[?#].*)?$/i.test(source)) {
    return source;
  }

  if ((mediaType === 'image' || mediaType === 'avatar') && /\/thumbnail\?id=[^&\?#]+(?:&sz=\w+)?(?:[&#].*)?$/i.test(source)) {
    return source;
  }

  const driveMatch = source.match(/(?:https?:\/\/)?drive\.google\.com\/(?:file\/d\/([^\/\?#]+)|open\?id=([^&\?#]+)|uc\?(?:export=download&)?id=([^&\?#]+))(?:[\/\?#].*)?$/i);
  const fileId = driveMatch && (driveMatch[1] || driveMatch[2] || driveMatch[3]);
  if (!fileId) return source;

  switch (mediaType) {
    case 'image':
      return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1280`;
    case 'avatar':
      return `https://drive.google.com/thumbnail?id=${fileId}&sz=w256`;
    case 'video':
      return `https://drive.google.com/file/d/${fileId}/preview`;
    default:
      return source;
  }
}

function getVideoSource(videoUrl) {
  const url = String(videoUrl || '').trim();
  if (!url) {
    return { type: 'mp4', url: '' };
  }

  const driveMatch = url.match(/drive\.google\.com\/(?:file\/d\/([^\/\?&]+)|open\?id=([^&]+)|uc\?export=download&id=([^&]+))/i);
  if (driveMatch) {
    const fileId = driveMatch[1] || driveMatch[2] || driveMatch[3];
    if (fileId) {
      return {
        type: 'drive',
        url: `https://drive.google.com/file/d/${fileId}/preview`
      };
    }
  }

  const mp4Regex = /\.(mp4|m4v)(?:[?#].*)?$/i;
  if (mp4Regex.test(url)) {
    return { type: 'mp4', url };
  }

  return { type: 'mp4', url };
}

async function ensureSeedData() {
  const rootSnapshot = await get(ref(db));
  if (rootSnapshot.exists()) {
    const data = rootSnapshot.val() || {};
    if (data.categories && data.videos && data.channels) {
      return;
    }
  }

  const seedData = {
    categories: {
      all: { id: 'all', name: 'All' },
      music: { id: 'music', name: 'Music' },
      gaming: { id: 'gaming', name: 'Gaming' },
      news: { id: 'news', name: 'News' },
      movies: { id: 'movies', name: 'Movies' },
      programming: { id: 'programming', name: 'Programming' },
      cricket: { id: 'cricket', name: 'Cricket' },
      ai: { id: 'ai', name: 'AI' },
      podcasts: { id: 'podcasts', name: 'Podcasts' }
    },
    channels: {
      techwave: {
        channelId: 'techwave',
        channelName: 'TechWave',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80',
        banner: 'https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=1200&q=80',
        subscribers: 1820000,
        verified: true,
        description: 'Builds, tutorials, and product reviews for modern creators.'
      },
      craftflix: {
        channelId: 'craftflix',
        channelName: 'Craftflix',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80',
        banner: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1200&q=80',
        subscribers: 960000,
        verified: true,
        description: 'A cinematic look at short films, storytelling, and editing.'
      },
      dailypulse: {
        channelId: 'dailypulse',
        channelName: 'Daily Pulse',
        avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&q=80',
        banner: 'https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1200&q=80',
        subscribers: 740000,
        verified: false,
        description: 'Fast, reliable coverage of the day’s biggest stories.'
      }
    },
    videos: {
      'video-1': {
        videoId: 'video-1',
        videoUrl: 'https://drive.google.com/uc?export=download&id=19pc604UJIkbg9-4MgXv7WbK-OBK_qw3-',
        title: 'Designing a lightning-fast UI system',
        description: 'A deep dive into performant patterns, minimal bundles, and resilient component architecture.',
        thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80',
        duration: '12:14',
        views: 12840,
        uploadDate: '2 days ago',
        category: 'Programming',
        channelId: 'techwave',
        channelName: 'TechWave',
        channelAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80',
        verified: true,
        tags: ['ui', 'performance', 'frontend']
      },
      'video-2': {
        videoId: 'video-2',
        videoUrl: 'https://drive.google.com/uc?export=download&id=19pc604UJIkbg9-4MgXv7WbK-OBK_qw3-',
        title: 'A cinematic nighttime city edit',
        description: 'Watch how a short-form cinematic edit comes together from storyboard to final colour grade.',
        thumbnail: 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=900&q=80',
        duration: '06:53',
        views: 9260,
        uploadDate: '5 days ago',
        category: 'Movies',
        channelId: 'craftflix',
        channelName: 'Craftflix',
        channelAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80',
        verified: true,
        tags: ['cinema', 'editing', 'short film']
      },
      'video-3': {
        videoId: 'video-3',
        videoUrl: 'https://drive.google.com/uc?export=download&id=19pc604UJIkbg9-4MgXv7WbK-OBK_qw3-',
        title: 'Live match highlights and analysis',
        description: 'A full recap of a thrilling match with expert commentary.',
        thumbnail: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=900&q=80',
        duration: '08:10',
        views: 18530,
        uploadDate: '1 day ago',
        category: 'Cricket',
        channelId: 'dailypulse',
        channelName: 'Daily Pulse',
        channelAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&q=80',
        verified: false,
        tags: ['sports', 'cricket', 'highlights']
      },
      'video-4': {
        videoId: 'video-4',
        videoUrl: 'https://drive.google.com/uc?export=download&id=19pc604UJIkbg9-4MgXv7WbK-OBK_qw3-',
        title: 'How AI assistants are changing search',
        description: 'An overview of current AI search experiences and what it means for publishers.',
        thumbnail: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=900&q=80',
        duration: '10:02',
        views: 15420,
        uploadDate: '3 days ago',
        category: 'AI',
        channelId: 'techwave',
        channelName: 'TechWave',
        channelAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80',
        verified: true,
        tags: ['ai', 'search', 'innovation']
      },
      'video-5': {
        videoId: 'video-5',
        videoUrl: 'https://drive.google.com/uc?export=download&id=19pc604UJIkbg9-4MgXv7WbK-OBK_qw3-',
        title: 'Studio session: ambient music for focus',
        description: 'A smooth soundtrack for focused work and calm evenings.',
        thumbnail: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=900&q=80',
        duration: '04:41',
        views: 7710,
        uploadDate: '6 days ago',
        category: 'Music',
        channelId: 'craftflix',
        channelName: 'Craftflix',
        channelAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80',
        verified: true,
        tags: ['music', 'focus', 'lofi']
      },
      'video-6': {
        videoId: 'video-6',
        videoUrl: 'https://drive.google.com/uc?export=download&id=19pc604UJIkbg9-4MgXv7WbK-OBK_qw3-',
        title: 'Behind the scenes of a live game stream',
        description: 'See how a gaming stream is planned, produced, and delivered to an audience.',
        thumbnail: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=80',
        duration: '09:27',
        views: 11680,
        uploadDate: '7 days ago',
        category: 'Gaming',
        channelId: 'dailypulse',
        channelName: 'Daily Pulse',
        channelAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&q=80',
        verified: false,
        tags: ['gaming', 'streaming', 'twitch']
      }
    },
    comments: {
      'video-1': [
        { id: 'comment-1', author: 'Mina', text: 'This is a fantastic breakdown of the whole flow.', replies: [], pinned: true }
      ]
    },
    likes: {
      'video-1': 142,
      'video-2': 81,
      'video-3': 97,
      'video-4': 58,
      'video-5': 66,
      'video-6': 88
    },
    views: {
      'video-1': 12840,
      'video-2': 9260,
      'video-3': 18530,
      'video-4': 15420,
      'video-5': 7710,
      'video-6': 11680
    },
    history: {
      [userId]: []
    },
    watchLater: {
      [userId]: []
    },
    likedVideos: {
      [userId]: []
    },
    subscriptions: {
      [userId]: ['techwave', 'craftflix']
    },
    settings: {
      [userId]: { theme: 'light' }
    },
    searchHistory: {
      [userId]: []
    },
    recentSearches: {
      [userId]: []
    },
    users: {
      [userId]: {
        userId,
        displayName: 'Demo Viewer',
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=120&q=80'
      }
    }
  };

  await set(ref(db), seedData);
}

function observeDatabase() {
  onValue(ref(db), async (snapshot) => {
    const data = snapshot.val() || {};
    state.categories = toArray(data.categories);
    state.videos = toArray(data.videos);
    state.channels = toArray(data.channels);
    state.comments = data.comments || {};
    state.likes = data.likes || {};
    state.views = data.views || {};
    state.searchHistory = data.searchHistory?.[userId] || [];
    state.recentSearches = data.recentSearches?.[userId] || [];

    if (!state.categories.length) {
      state.categories = [
        { id: 'all', name: 'All' },
        { id: 'music', name: 'Music' },
        { id: 'gaming', name: 'Gaming' },
        { id: 'news', name: 'News' },
        { id: 'movies', name: 'Movies' },
        { id: 'programming', name: 'Programming' },
        { id: 'cricket', name: 'Cricket' },
        { id: 'ai', name: 'AI' },
        { id: 'podcasts', name: 'Podcasts' }
      ];
    }

    if (!state.videos.length) {
      state.error = 'No videos available yet. Please check the database connection.';
    }

    state.loading = false;
    renderCategories();
    renderFeed();
    renderStatus();
    document.body.classList.remove('loading');
    initializeRouter();
  }, handleDatabaseError);
}

// removed automatic videoUrl population to keep Firebase as single source of truth.

function observeUserState() {
  onValue(ref(db, `users/${userId}`), (snapshot) => {
    if (snapshot.exists()) {
      const userData = snapshot.val() || {};
      if (userData.theme) {
        applyTheme(userData.theme);
      }
    }
  });

  onValue(ref(db, `history/${userId}`), (snapshot) => {
    state.history = snapshot.val() || [];
  });

  onValue(ref(db, `watchLater/${userId}`), (snapshot) => {
    state.watchLater = snapshot.val() || [];
  });

  onValue(ref(db, `likedVideos/${userId}`), (snapshot) => {
    state.likedVideos = snapshot.val() || [];
  });

  onValue(ref(db, `subscriptions/${userId}`), (snapshot) => {
    state.subscriptions = snapshot.val() || [];
  });
}

function closeSidebar() {
  elements.appSidebar?.classList.remove('open');
  elements.sidebarOverlay?.classList.remove('active');
  document.body.classList.remove('sidebar-open');
}

function openSidebar() {
  elements.appSidebar?.classList.add('open');
  elements.sidebarOverlay?.classList.add('active');
  document.body.classList.add('sidebar-open');
}

function toggleSidebar() {
  if (!elements.appSidebar) return;
  if (window.innerWidth > 991) return;
  elements.appSidebar.classList.contains('open') ? closeSidebar() : openSidebar();
}

function closeMobileSearch() {
  document.querySelector('.app-header')?.classList.remove('search-open');
}

function toggleMobileSearch() {
  const header = document.querySelector('.app-header');
  if (!header) return;
  const isOpen = header.classList.contains('search-open');
  if (isOpen) {
    closeMobileSearch();
    elements.searchInput?.blur();
  } else {
    header.classList.add('search-open');
    setTimeout(() => elements.searchInput?.focus(), 50);
  }
}

function handleSearchSubmit(event) {
  event.preventDefault();
  const term = elements.searchInput.value.trim();
  state.searchTerm = term;
  state.currentView = 'home';
  if (term) {
    updateSearchHistory(term);
  }
  renderFeed();
  elements.searchSuggestions.hidden = true;
  closeMobileSearch();
}

function handleSearchInput() {
  state.searchTerm = elements.searchInput.value.trim();
  renderSuggestions();
}

function updateSearchHistory(term) {
  const sanitized = term.toLowerCase();
  const updated = [sanitized, ...state.searchHistory.filter((item) => item !== sanitized)].slice(0, 6);
  state.searchHistory = updated;
  set(ref(db, `searchHistory/${userId}`), updated);
  set(ref(db, `recentSearches/${userId}`), updated);
}

function renderSuggestions() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const suggestions = query
    ? state.videos.filter((video) => {
        const haystack = `${video.title} ${video.description} ${video.tags.join(' ')} ${video.channelName}`.toLowerCase();
        return haystack.includes(query);
      }).slice(0, 5)
    : state.recentSearches.slice(0, 5);

  if (!query && !suggestions.length) {
    elements.searchSuggestions.hidden = true;
    return;
  }

  elements.searchSuggestions.hidden = false;
  elements.searchSuggestions.innerHTML = suggestions.map((video) => {
    const label = query ? video.title : video;
    return `<button type="button" class="suggestion-item" data-value="${label}">${label}</button>`;
  }).join('');

  elements.searchSuggestions.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => {
      elements.searchInput.value = button.dataset.value;
      state.searchTerm = button.dataset.value;
      elements.searchSuggestions.hidden = true;
      handleSearchSubmit({ preventDefault() {} });
    });
  });
}

function renderCategories() {
  elements.categoryList.innerHTML = '';
  if (state.loading) {
    Array.from({ length: 8 }).forEach(() => {
      const chip = document.createElement('button');
      chip.className = 'category-chip skeleton';
      chip.type = 'button';
      chip.textContent = 'Loading';
      elements.categoryList.appendChild(chip);
    });
    return;
  }

  const categories = [{ id: 'All', name: 'All' }, ...state.categories.filter((category) => category.id !== 'all')];
  categories.forEach((category) => {
    const button = document.createElement('button');
    button.className = `category-chip${category.name === state.currentCategory ? ' active' : ''}`;
    button.type = 'button';
    button.textContent = category.name;
    button.addEventListener('click', () => {
      state.currentCategory = category.name;
      renderCategories();
      renderFeed();
    });
    elements.categoryList.appendChild(button);
  });

  requestAnimationFrame(() => {
    const activeButton = elements.categoryList.querySelector('.category-chip.active');
    if (activeButton) {
      activeButton.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  });
}

function renderFeed() {
  elements.videoSection.innerHTML = '';
  if (state.loading) {
    renderSkeletons();
    return;
  }

  const visibleVideos = getVisibleVideos();
  if (!visibleVideos.length) {
    elements.videoSection.innerHTML = `
      <div class="empty-state">
        <h2>No videos found</h2>
        <p>Try another search or switch views.</p>
      </div>`;
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'video-grid';

  visibleVideos.forEach((video) => {
    grid.appendChild(createVideoCard(video));
  });

  elements.videoSection.appendChild(grid);
}

function getVisibleVideos() {
  const query = state.searchTerm.trim().toLowerCase();
  const byCategory = state.currentCategory === 'All'
    ? state.videos
    : state.videos.filter((video) => video.category.toLowerCase() === state.currentCategory.toLowerCase());

  return byCategory.filter((video) => {
    const matchesView = matchView(video);
    const matchesQuery = !query || `${video.title} ${video.description} ${video.tags.join(' ')} ${video.channelName}`.toLowerCase().includes(query);
    return matchesView && matchesQuery;
  });
}

function matchView(video) {
  switch (state.currentView) {
    case 'subscriptions':
      return state.subscriptions.includes(video.channelId);
    case 'history':
      return state.history.includes(video.videoId);
    case 'watchLater':
      return state.watchLater.includes(video.videoId);
    case 'likedVideos':
      return state.likedVideos.includes(video.videoId);
    case 'channel':
      return video.channelId === 'techwave';
    default:
      return true;
  }
}

function renderStatus() {
  const visibleVideos = getVisibleVideos();
  const viewLabel = state.currentView === 'home' ? 'Home' : state.currentView.replace(/([A-Z])/g, ' $1');
  elements.pageStatus.textContent = state.error
    ? state.error
    : `${visibleVideos.length} video${visibleVideos.length === 1 ? '' : 's'} in ${viewLabel}${state.currentCategory !== 'All' ? ` • ${state.currentCategory}` : ''}${state.searchTerm ? ` • “${state.searchTerm}”` : ''}`;
}

function createVideoCard(video) {
  const card = document.createElement('article');
  card.className = 'video-card';
  card.innerHTML = `
    <div class="video-thumbnail">
      <img src="${normalizeMediaUrl(video.thumbnail, 'image')}" alt="${video.title}" loading="lazy">
      <span class="video-duration">${video.duration}</span>
    </div>
    <div class="video-content">
      <img src="${normalizeMediaUrl(video.channelAvatar, 'avatar')}" alt="${video.channelName}" class="channel-avatar" loading="lazy">
      <div class="video-details">
        <h3 class="video-title">${video.title}</h3>
        <p class="video-channel">${video.channelName}${video.verified ? ' <span class="verified-badge">✓</span>' : ''}</p>
        <div class="video-meta">
          <span>${formatViewCount(getVideoViews(video.videoId))} views</span>
          <span>•</span>
          <span>${video.uploadDate}</span>
        </div>
      </div>
    </div>`;

  card.addEventListener('click', () => navigateToVideo(video.videoId));
  return card;
}

function parseVideoIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('v');
}

function buildVideoUrl(videoId) {
  const normalizedId = videoId ? String(videoId).trim() : '';
  return normalizedId ? `/?v=${encodeURIComponent(normalizedId)}` : '/';
}

function updateBrowserUrl(videoId, options = {}) {
  const { replace = false, isHome = false } = options;
  const url = isHome ? '/' : buildVideoUrl(videoId);
  if (replace) {
    history.replaceState({ videoId: isHome ? null : videoId }, '', url);
  } else {
    history.pushState({ videoId: isHome ? null : videoId }, '', url);
  }
}

function navigateHome(replace = false) {
  updateBrowserUrl(null, { replace, isHome: true });

  state.currentVideo = null;
  state.descriptionExpanded = false;
  state.currentView = 'home';
  elements.watchPanel.hidden = true;
  renderFeed();
  renderStatus();
}

function renderNotFoundPage(videoId) {
  state.currentVideo = null;
  elements.watchPanel.hidden = false;
  elements.watchPanel.innerHTML = `
    <div class="watch-grid not-found-page">
      <div class="not-found-message">
        <h1>Video not found</h1>
        <p>We could not find a video for <strong>${videoId || 'this URL'}</strong>.</p>
        <button type="button" id="backHomeButton">Back to Home</button>
      </div>
    </div>`;
  const backButton = elements.watchPanel.querySelector('#backHomeButton');
  if (backButton) {
    backButton.addEventListener('click', () => navigateHome());
  }
}

function openVideo(videoId, options = {}) {
  const { updateHistory = true, replaceState = false, scrollTop = false } = options;
  const video = state.videos.find((item) => item.videoId === videoId);
  if (!video) {
    if (updateHistory) {
      updateBrowserUrl(videoId, { replace: replaceState });
    }
    renderNotFoundPage(videoId);
    return;
  }

  if (updateHistory) {
    updateBrowserUrl(videoId, { replace: replaceState });
  }

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const prevPlayer = document.querySelector('#player');
  if (prevPlayer && typeof prevPlayer._cleanup === 'function') {
    try { prevPlayer._cleanup(); } catch (e) {}
    try { prevPlayer.pause(); } catch (e) {}
  }

  state.currentVideo = video;
  state.descriptionExpanded = false;
  addToList('history', video.videoId);
  renderWatchPanel(video);
  renderFeed();
  renderStatus();
}

function navigateToVideo(videoId) {
  openVideo(videoId, { updateHistory: true, scrollTop: true });
}

function handleRouteChange(replace = false) {
  const videoId = parseVideoIdFromUrl();
  if (videoId) {
    const video = state.videos.find((item) => item.videoId === videoId);
    if (video) {
      openVideo(video.videoId, { updateHistory: false, replaceState: replace, scrollTop: true });
      return;
    }
    renderNotFoundPage(videoId);
    return;
  }

  navigateHome(replace);
}

let routerInitialized = false;

function shareVideo(videoId) {
  const url = `${window.location.origin}${buildVideoUrl(videoId)}`;
  const title = state.currentVideo?.title || 'YouTube Clone video';
  const text = `Watch ${title} on YouTube Clone`;

  if (navigator.share) {
    navigator.share({ title, text, url }).catch(() => {
      navigator.clipboard.writeText(url).catch(() => {});
    });
    return;
  }

  navigator.clipboard.writeText(url).catch(() => {}).then(() => {
    showToast('Video link copied to clipboard');
  });
}

function showToast(message) {
  let toast = document.querySelector('.app-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'app-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove('visible');
  }, 2000);
}

function initializeRouter() {
  if (routerInitialized) return;
  routerInitialized = true;
  window.addEventListener('popstate', () => handleRouteChange(true));
  handleRouteChange(true);
}

function renderSkeletons() {
  const grid = document.createElement('div');
  grid.className = 'video-grid';
  Array.from({ length: 6 }).forEach(() => {
    const card = document.createElement('article');
    card.className = 'video-card skeleton-card';
    card.innerHTML = `
      <div class="video-thumbnail skeleton"></div>
      <div class="video-content">
        <div class="avatar-circle skeleton"></div>
        <div class="video-details">
          <div class="title-line skeleton"></div>
          <div class="channel-line skeleton"></div>
          <div class="meta-line skeleton"></div>
        </div>
      </div>`;
    grid.appendChild(card);
  });
  elements.videoSection.appendChild(grid);
}

function renderWatchPanel(video) {
  const relatedVideos = state.videos.filter((item) => item.category === video.category && item.videoId !== video.videoId).slice(0, 4);
  const likes = state.likes[video.videoId] || 0;
  const comments = state.comments[video.videoId] || [];
  const channel = getChannel(video.channelId);
  const subscribed = channel ? isSubscribed(channel.channelId) : false;

  elements.watchPanel.hidden = false;
  const source = getVideoSource(normalizeMediaUrl(video.videoUrl, 'video'));
  const hasUrl = !!source.url;
  const playerMarkup = hasUrl
    ? source.type === 'mp4'
      ? `<video id="player" playsinline preload="metadata" poster="${normalizeMediaUrl(video.thumbnail, 'image')}"></video>`
      : `<iframe id="player" src="${source.url}" title="${video.title}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
    : `<div class="video-unavailable">Video unavailable</div>`;

  elements.watchPanel.innerHTML = `
    <div class="watch-grid">
      <div>
        <div class="video-player">
          ${playerMarkup}
        </div>
        <div class="watch-details">
          <h1>${video.title}</h1>
          <div class="meta-row">
            <span>${formatViewCount(getVideoViews(video.videoId))} views</span>
            <span>•</span>
            <span>${video.uploadDate}</span>
          </div>
          <div class="watch-actions">
            <button type="button" data-action="like"> <iconify-icon icon="mdi:thumb-up-outline"></iconify-icon> Like ${likes}</button>
            <button type="button" data-action="dislike"> <iconify-icon icon="mdi:thumb-down-outline"></iconify-icon> Dislike</button>
            <button type="button" data-action="share"> <iconify-icon icon="mdi:share-variant"></iconify-icon> Share</button>
            <button type="button" data-action="clip"> <iconify-icon icon="mdi:scissors-cutting"></iconify-icon> Clip</button>
            <button type="button" data-action="save"> <iconify-icon icon="mdi:content-save-outline"></iconify-icon> Save</button>
            <button type="button" data-action="more"> <iconify-icon icon="mdi:dots-vertical"></iconify-icon> More</button>
          </div>
          <div class="channel-card">
            <img src="${normalizeMediaUrl(channel?.avatar || video.channelAvatar, 'avatar')}" alt="${channel?.channelName || video.channelName}" class="channel-avatar" loading="lazy">
            <div class="channel-meta">
              <h3>${channel?.channelName || video.channelName}${channel?.verified ? ' <span class="verified-badge">✓</span>' : video.verified ? ' <span class="verified-badge">✓</span>' : ''}</h3>
              <p>${channel?.subscribers ? `${formatViewCount(channel.subscribers)} subscribers` : ''}</p>
            </div>
            <button type="button" class="subscribe-button${subscribed ? ' subscribed' : ''}" id="subscribeButton">${subscribed ? 'Subscribed' : 'Subscribe'}</button>
          </div>
          <div class="description-card">
            <p class="description-text${state.descriptionExpanded ? ' expanded' : ''}">${video.description}</p>
            <button type="button" class="description-toggle" id="descriptionToggle">${state.descriptionExpanded ? 'Show less' : 'Show more'}</button>
          </div>
          <div class="comment-form-wrapper">
            <form class="comment-form" id="commentForm">
              <input id="commentAuthor" type="text" placeholder="Your name" required>
              <textarea id="commentText" rows="3" placeholder="Add a public comment" required></textarea>
              <button type="submit">Comment</button>
            </form>
          </div>
          <div class="comments-list">
            ${comments.map((comment) => `
              <div class="comment-card" data-comment-id="${comment.id}">
                <div class="comment-header">
                  <div class="comment-avatar">${comment.author.charAt(0).toUpperCase()}</div>
                  <div class="comment-meta">
                    <strong>${comment.author}</strong>
                    <span>${formatRelativeTime(comment.timestamp)}</span>
                  </div>
                  ${comment.author === 'Demo Viewer' ? '<button class="delete-comment" aria-label="Delete comment">Delete</button>' : ''}
                </div>
                <p>${comment.text}</p>
                <div class="comment-actions">
                  <button type="button"><iconify-icon icon="mdi:thumb-up-outline"></iconify-icon> Like</button>
                  <button type="button"><iconify-icon icon="mdi:thumb-down-outline"></iconify-icon> Dislike</button>
                  <button type="button"><iconify-icon icon="mdi:reply"></iconify-icon> Reply</button>
                </div>
              </div>`).join('')}
          </div>
        </div>
      </div>
      <div>
        <h2>Related videos</h2>
        <div class="related-list">
          ${relatedVideos.map((item) => `
            <div class="related-card" data-video-id="${item.videoId}">
              <div class="related-thumb">
                <img src="${normalizeMediaUrl(item.thumbnail, 'image')}" alt="${item.title}" loading="lazy">
                <span class="related-duration">${item.duration}</span>
              </div>
              <div class="related-info">
                <strong>${item.title}</strong>
                <p>${item.channelName}</p>
                <p class="related-meta">${formatViewCount(getVideoViews(item.videoId))} views • ${item.uploadDate}</p>
              </div>
            </div>`).join('')}
        </div>
      </div>
    </div>`;

  elements.watchPanel.querySelectorAll('[data-video-id]').forEach((card) => {
    card.addEventListener('click', () => navigateToVideo(card.dataset.videoId));
  });

  elements.watchPanel.querySelector('[data-action="like"]').addEventListener('click', () => toggleLike(video.videoId));
  elements.watchPanel.querySelector('[data-action="share"]').addEventListener('click', () => shareVideo(video.videoId));
  elements.watchPanel.querySelector('[data-action="save"]').addEventListener('click', () => toggleWatchLater(video.videoId));
  elements.watchPanel.querySelector('#subscribeButton').addEventListener('click', () => toggleSubscription(channel.channelId));
  elements.watchPanel.querySelector('#descriptionToggle').addEventListener('click', () => {
    state.descriptionExpanded = !state.descriptionExpanded;
    renderWatchPanel(video);
  });
  elements.watchPanel.querySelector('#commentForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const author = document.getElementById('commentAuthor').value.trim();
    const text = document.getElementById('commentText').value.trim();
    if (!author || !text) return;
    addComment(video.videoId, author, text);
  });

  // comment delete handlers
  elements.watchPanel.querySelectorAll('.delete-comment').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const card = e.target.closest('.comment-card');
      const commentId = card.dataset.commentId;
      deleteComment(video.videoId, commentId);
    });
  });

  // player setup
  const player = elements.watchPanel.querySelector('#player');
  if (player) {
    try {
      if (!navigator.onLine) {
        showPlayerMessage('You are offline. Video may not load.');
      }
      if (source.type === 'mp4') {
        player.src = source.url;
        setupPlayer(player, video);
      } else if (source.type === 'drive') {
        player.src = source.url;
        clearPlayerMessage();
      }
    } catch (err) {
      console.error('Failed to initialize player source', err);
      showPlayerMessage('Video unavailable');
    }
  } else {
    clearPlayerMessage();
  }

  // PiP / theater / mini handlers
  const pipButton = elements.watchPanel.querySelector('#pipButton');
  const theaterButton = elements.watchPanel.querySelector('#theaterButton');
  const miniButton = elements.watchPanel.querySelector('#miniButton');
  const speedSelect = elements.watchPanel.querySelector('#speedSelect');
  if (speedSelect && source.type !== 'mp4') {
    speedSelect.disabled = true;
    speedSelect.title = 'Speed control available only for MP4 playback';
  }
  const isVideoPlayer = source.type === 'mp4' && player && player.tagName === 'VIDEO';

  if (speedSelect && !isVideoPlayer) {
    speedSelect.disabled = true;
    speedSelect.title = 'Speed control available only for MP4 playback';
  }
  if (pipButton && !isVideoPlayer) {
    pipButton.disabled = true;
    pipButton.title = 'Picture-in-picture available only for MP4 playback';
  }

  if (pipButton && isVideoPlayer) pipButton.addEventListener('click', async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await player.requestPictureInPicture();
      }
    } catch (err) {
      console.warn('PiP failed', err);
    }
  });

  if (theaterButton) theaterButton.addEventListener('click', () => {
    elements.watchPanel.classList.toggle('theater');
  });

  if (miniButton) miniButton.addEventListener('click', () => {
    elements.watchPanel.classList.toggle('mini');
  });

  if (speedSelect && isVideoPlayer) speedSelect.addEventListener('change', (e) => {
    player.playbackRate = Number(e.target.value);
  });
}

function addComment(videoId, author, text) {
  const comments = Array.isArray(state.comments[videoId]) ? state.comments[videoId] : [];
  comments.unshift({ id: `comment-${Date.now()}`, author, text, replies: [], pinned: false });
  state.comments[videoId] = comments;
  set(ref(db, `comments/${videoId}`), comments);
  renderWatchPanel(state.currentVideo);
}

function toggleLike(videoId) {
  const liked = state.likedVideos.includes(videoId);
  if (liked) {
    state.likedVideos = state.likedVideos.filter((id) => id !== videoId);
  } else {
    state.likedVideos = [videoId, ...state.likedVideos.filter((id) => id !== videoId)].slice(0, 12);
  }
  set(ref(db, `likedVideos/${userId}`), state.likedVideos);
  renderWatchPanel(state.currentVideo);
  renderFeed();
}

function toggleWatchLater(videoId) {
  const present = state.watchLater.includes(videoId);
  if (present) {
    state.watchLater = state.watchLater.filter((id) => id !== videoId);
  } else {
    state.watchLater = [videoId, ...state.watchLater.filter((id) => id !== videoId)].slice(0, 12);
  }
  set(ref(db, `watchLater/${userId}`), state.watchLater);
  renderWatchPanel(state.currentVideo);
  renderFeed();
}

function addToList(listName, value) {
  const list = Array.isArray(state[listName]) ? state[listName] : [];
  const next = [value, ...list.filter((item) => item !== value)].slice(0, 12);
  state[listName] = next;
  set(ref(db, `${listName}/${userId}`), next);
}

async function incrementViewCount(videoId) {
  const current = state.views[videoId] || 0;
  const next = current + 1;
  state.views[videoId] = next;
  try {
    await set(ref(db, `views/${videoId}`), next);
  } catch (err) {
    console.error('Failed to update view count', err);
  }
}

function getVideoViews(videoId) {
  return state.views[videoId] || 0;
}

// Player helpers: save resume position (debounced), load resume, handle auto-next and keyboard shortcuts
function setupPlayer(player, video) {
  let saveTimer = null;
  let viewIncremented = false;
  let buffering = false;
  const resumeKey = `resume_${userId}_${video.videoId}`;

  // try to load resume from database first
  get(ref(db, `resume/${userId}/${video.videoId}`)).then((snap) => {
    const data = snap.val();
    if (data && typeof data.currentTime === 'number' && data.currentTime > 5) {
      // resume automatically
      player.currentTime = data.currentTime;
    }
  }).catch(() => {});

  // autoplay
  player.autoplay = true;
  // when metadata loads, try to play
  player.addEventListener('loadedmetadata', () => {
    player.play().catch(() => {});
  });

  // save currentTime periodically (every 5 seconds while playing)
  player.addEventListener('timeupdate', () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveResume(video.videoId, player.currentTime);
    }, 1500);
    // increment view after user has watched at least 5 seconds
    if (!viewIncremented && player.currentTime >= 5) {
      viewIncremented = true;
      incrementViewCount(video.videoId).catch(() => {});
    }
  });

  // when paused or ended, save immediately
  player.addEventListener('pause', () => saveResume(video.videoId, player.currentTime));
  player.addEventListener('ended', () => {
    saveResume(video.videoId, 0); // reset resume when finished
    playNext(video.videoId);
  });

  // buffering and loading states
  player.addEventListener('waiting', () => {
    buffering = true;
    showPlayerMessage('Buffering...');
  });

  player.addEventListener('playing', () => {
    buffering = false;
    clearPlayerMessage();
  });

  player.addEventListener('loadstart', () => {
    showPlayerMessage('Loading...');
  });

  player.addEventListener('canplay', () => {
    clearPlayerMessage();
  });

  player.addEventListener('error', (e) => {
    console.error('Video playback error', e);
    showPlayerMessage('Video unavailable');
  });

  // keyboard shortcuts scoped to document while watchPanel visible
  const keyHandler = (e) => {
    if (elements.watchPanel.hidden) return;
    switch (e.key) {
      case ' ':
        e.preventDefault();
        if (player.paused) player.play(); else player.pause();
        break;
      case 'ArrowRight':
        player.currentTime = Math.min(player.duration || 0, player.currentTime + 5);
        break;
      case 'ArrowLeft':
        player.currentTime = Math.max(0, player.currentTime - 5);
        break;
      case 'f':
        if (document.fullscreenElement) document.exitFullscreen(); else player.requestFullscreen().catch(() => {});
        break;
      case 'm':
        player.muted = !player.muted;
        break;
      case '>' :
      case '.':
        player.playbackRate = Math.min(4, player.playbackRate + 0.25);
        break;
      case '<':
      case ',':
        player.playbackRate = Math.max(0.25, player.playbackRate - 0.25);
        break;
    }
  };

  document.addEventListener('keydown', keyHandler);

  // cleanup when panel hidden or next video opens
  const cleanup = () => {
    document.removeEventListener('keydown', keyHandler);
    if (saveTimer) clearTimeout(saveTimer);
  };

  // expose cleanup for other flows
  player._cleanup = cleanup;
}

function saveResume(videoId, currentTime) {
  const payload = { currentTime: Math.max(0, Math.floor(currentTime)), updatedAt: Date.now() };
  set(ref(db, `resume/${userId}/${videoId}`), payload).catch(() => {});
}

function showPlayerMessage(message) {
  const container = elements.watchPanel.querySelector('.video-player');
  if (!container) return;
  let el = container.querySelector('.player-message');
  if (!el) {
    el = document.createElement('div');
    el.className = 'player-message';
    el.setAttribute('role', 'status');
    el.style.padding = '12px';
    el.style.color = '#fff';
    el.style.background = 'rgba(0,0,0,0.6)';
    el.style.position = 'absolute';
    el.style.left = '12px';
    el.style.right = '12px';
    el.style.top = '12px';
    el.style.borderRadius = '8px';
    container.style.position = 'relative';
    container.appendChild(el);
  }
  el.textContent = message;
}

function clearPlayerMessage() {
  const container = elements.watchPanel.querySelector('.video-player');
  if (!container) return;
  const el = container.querySelector('.player-message');
  if (el) el.remove();
}

function deleteComment(videoId, commentId) {
  const comments = Array.isArray(state.comments[videoId]) ? state.comments[videoId] : [];
  const next = comments.filter((c) => c.id !== commentId);
  state.comments[videoId] = next;
  set(ref(db, `comments/${videoId}`), next);
  renderWatchPanel(state.currentVideo);
}

function playNext(currentId) {
  // prefer related by category, otherwise next in list
  const current = state.videos.find((v) => v.videoId === currentId);
  if (!current) return;
  const related = state.videos.filter((v) => v.category === current.category && v.videoId !== currentId);
  if (related.length) {
    navigateToVideo(related[0].videoId);
    return;
  }
  const idx = state.videos.findIndex((v) => v.videoId === currentId);
  if (idx >= 0 && idx < state.videos.length - 1) {
    navigateToVideo(state.videos[idx + 1].videoId);
  }
}

function formatViewCount(value) {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

function handleCategoryWheel(event) {
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    event.preventDefault();
    elements.categoryList.scrollLeft += event.deltaY;
  }
}

function updateConnectionStatus() {
  state.offline = !navigator.onLine;
  elements.pageStatus.textContent = state.offline
    ? 'You are offline. Showing the last available content.'
    : elements.pageStatus.textContent || 'Loading your feed...';
}

function handleDatabaseError(error) {
  state.loading = false;
  state.error = 'Unable to reach Firebase right now. Showing the local experience.';
  renderFeed();
  renderStatus();
  document.body.classList.remove('loading');
  console.error(error);
}

function getChannel(channelId) {
  return state.channels.find((channel) => channel.channelId === channelId) || null;
}

function isSubscribed(channelId) {
  return state.subscriptions.includes(channelId);
}

function toggleSubscription(channelId) {
  const subscribed = isSubscribed(channelId);
  state.subscriptions = subscribed
    ? state.subscriptions.filter((id) => id !== channelId)
    : [channelId, ...state.subscriptions.filter((id) => id !== channelId)];
  set(ref(db, `subscriptions/${userId}`), state.subscriptions);
  renderWatchPanel(state.currentVideo);
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return '1 day ago';
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function toArray(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  return Object.values(value);
}

// Initialize app after DOM ready
document.addEventListener('DOMContentLoaded', async () => {
  elements = {
    categoryList: document.getElementById('categoryList'),
    videoSection: document.getElementById('videoSection'),
    pageStatus: document.getElementById('pageStatus'),
    watchPanel: document.getElementById('watchPanel'),
    searchInput: document.getElementById('searchInput'),
    searchForm: document.getElementById('searchForm'),
    searchSuggestions: document.getElementById('searchSuggestions'),
    themeToggle: document.getElementById('themeToggle'),
    menuButton: document.getElementById('menuButton'),
    mobileSearchButton: document.getElementById('mobileSearchButton'),
    appSidebar: document.querySelector('.app-sidebar'),
    sidebarOverlay: document.getElementById('sidebarOverlay'),
    brandLink: document.querySelector('.brand')
  };

  // apply saved theme and attach handlers
  applyTheme(loadTheme());
  // attach handlers
  if (elements.searchForm) elements.searchForm.addEventListener('submit', handleSearchSubmit);
  if (elements.searchInput) elements.searchInput.addEventListener('input', handleSearchInput);
  if (elements.categoryList) elements.categoryList.addEventListener('wheel', handleCategoryWheel, { passive: false });
  if (elements.menuButton) elements.menuButton.addEventListener('click', toggleSidebar);
  if (elements.mobileSearchButton) elements.mobileSearchButton.addEventListener('click', toggleMobileSearch);
  if (elements.sidebarOverlay) elements.sidebarOverlay.addEventListener('click', closeSidebar);
  if (elements.appSidebar) {
    elements.appSidebar.querySelectorAll('.sidebar-link').forEach((link) => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 991) {
          closeSidebar();
        }
      });
    });
  }
  if (elements.themeToggle) elements.themeToggle.addEventListener('click', () => {
    const next = document.body.classList.contains('dark') ? 'light' : 'dark';
    applyTheme(next);
    persistTheme(next);
  });
  if (elements.brandLink) {
    elements.brandLink.addEventListener('click', (event) => {
      event.preventDefault();
      navigateHome();
    });
  }

  // network status
  window.addEventListener('online', updateConnectionStatus);
  window.addEventListener('offline', updateConnectionStatus);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeSidebar();
      closeMobileSearch();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 991) {
      closeSidebar();
      closeMobileSearch();
    }
  });
  updateConnectionStatus();

  // ensure seed data only if DB empty, then observe DB
  try {
    await ensureSeedData();
  } catch (err) {
    console.warn('Seed data step failed:', err);
  }
  observeDatabase();
  observeUserState();

  renderCategories();
  renderFeed();
});
