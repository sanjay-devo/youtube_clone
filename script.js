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
  searchHistory: [],
  recentSearches: [],
  currentView: 'home',
  currentCategory: 'All',
  searchTerm: '',
  currentVideo: null,
  loading: true,
  error: '',
  offline: !navigator.onLine,
  theme: 'light'
};

const elements = {
  categoryList: document.getElementById('categoryList'),
  videoSection: document.getElementById('videoSection'),
  watchPanel: document.getElementById('watchPanel'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  searchSuggestions: document.getElementById('searchSuggestions'),
  pageStatus: document.getElementById('pageStatus'),
  menuButton: document.getElementById('menuButton'),
  sidebar: document.querySelector('.app-sidebar'),
  themeToggle: document.getElementById('themeToggle'),
  sidebarLinks: Array.from(document.querySelectorAll('.sidebar-link'))
};

init();

function init() {
  bindEvents();
  applyTheme(loadTheme());
  updateConnectionStatus();
  ensureSeedData().catch(handleDatabaseError);
  observeDatabase();
  observeUserState();
}

function bindEvents() {
  elements.searchForm.addEventListener('submit', handleSearchSubmit);
  elements.searchInput.addEventListener('input', handleSearchInput);
  elements.searchInput.addEventListener('focus', () => renderSuggestions());
  document.addEventListener('click', handleOutsideClick);
  elements.menuButton.addEventListener('click', toggleSidebar);
  elements.themeToggle.addEventListener('click', toggleTheme);
  elements.sidebarLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      setActiveView(link.dataset.view || 'home');
    });
  });
  elements.categoryList.addEventListener('wheel', handleCategoryWheel, { passive: false });
  window.addEventListener('online', updateConnectionStatus);
  window.addEventListener('offline', updateConnectionStatus);
}

function handleOutsideClick(event) {
  if (!elements.searchSuggestions.contains(event.target) && event.target !== elements.searchInput) {
    elements.searchSuggestions.hidden = true;
  }
}

function toggleSidebar() {
  elements.sidebar.classList.toggle('open');
}

function toggleTheme() {
  const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  persistTheme(nextTheme);
}

function setActiveView(view) {
  state.currentView = view;
  elements.sidebarLinks.forEach((link) => {
    link.classList.toggle('active', link.dataset.view === view);
  });
  renderFeed();
  renderStatus();
  if (state.currentVideo) {
    renderWatchPanel(state.currentVideo);
  } else {
    elements.watchPanel.hidden = true;
  }
}

function applyTheme(theme) {
  state.theme = theme;
  document.body.classList.toggle('dark', theme === 'dark');
  elements.themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  const icon = elements.themeToggle.querySelector('iconify-icon');
  if (icon) {
    icon.setAttribute('icon', theme === 'dark' ? 'mdi:weather-night' : 'mdi:white-balance-sunny');
  }
}

function loadTheme() {
  return localStorage.getItem('youtube-clone-theme') || 'light';
}

function persistTheme(theme) {
  localStorage.setItem('youtube-clone-theme', theme);
  update(ref(db, `settings/${userId}`), { theme });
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
  onValue(ref(db), (snapshot) => {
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
  }, handleDatabaseError);
}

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
      <img src="${video.thumbnail}" alt="${video.title}" loading="lazy">
      <span class="video-duration">${video.duration}</span>
    </div>
    <div class="video-content">
      <img src="${video.channelAvatar}" alt="${video.channelName}" class="channel-avatar" loading="lazy">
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

  card.addEventListener('click', () => openVideo(video.videoId));
  return card;
}

function renderSkeletons() {
  const grid = document.createElement('div');
  grid.className = 'video-grid';
  Array.from({ length: 6 }).forEach(() => {
    const skeleton = document.createElement('div');
    skeleton.className = 'skeleton-card';
    grid.appendChild(skeleton);
  });
  elements.videoSection.appendChild(grid);
}

function openVideo(videoId) {
  const video = state.videos.find((item) => item.videoId === videoId);
  if (!video) return;

  state.currentVideo = video;
  addToList('history', video.videoId);
  incrementViewCount(video.videoId);
  renderWatchPanel(video);
  renderFeed();
  renderStatus();
}

function renderWatchPanel(video) {
  const relatedVideos = state.videos.filter((item) => item.category === video.category && item.videoId !== video.videoId).slice(0, 4);
  const likes = state.likes[video.videoId] || 0;
  const comments = state.comments[video.videoId] || [];

  elements.watchPanel.hidden = false;
  elements.watchPanel.innerHTML = `
    <div class="watch-grid">
      <div>
        <div class="video-player">${video.title}</div>
        <div class="watch-details">
          <h1>${video.title}</h1>
          <div class="meta-row">
            <span>${formatViewCount(getVideoViews(video.videoId))} views</span>
            <span>•</span>
            <span>${video.uploadDate}</span>
          </div>
          <div class="watch-actions">
            <button type="button" data-action="like">👍 ${likes}</button>
            <button type="button" data-action="watch-later">${state.watchLater.includes(video.videoId) ? '✓ ' : ''}Watch later</button>
            <button type="button" data-action="share">Share</button>
          </div>
          <p>${video.description}</p>
          <form class="comment-form" id="commentForm">
            <input id="commentAuthor" type="text" placeholder="Your name" required>
            <textarea id="commentText" rows="3" placeholder="Add a public comment" required></textarea>
            <button type="submit">Comment</button>
          </form>
          <div class="comments-list">
            ${comments.map((comment) => `
              <div class="comment-card">
                <strong>${comment.author}</strong>
                <p>${comment.text}</p>
              </div>`).join('')}
          </div>
        </div>
      </div>
      <div>
        <h2>Related videos</h2>
        <div class="related-list">
          ${relatedVideos.map((item) => `
            <div class="related-card" data-video-id="${item.videoId}">
              <img src="${item.thumbnail}" alt="${item.title}" loading="lazy">
              <div>
                <strong>${item.title}</strong>
                <p class="video-info">${item.channelName}</p>
              </div>
            </div>`).join('')}
        </div>
      </div>
    </div>`;

  elements.watchPanel.querySelectorAll('[data-video-id]').forEach((card) => {
    card.addEventListener('click', () => openVideo(card.dataset.videoId));
  });

  elements.watchPanel.querySelector('[data-action="like"]').addEventListener('click', () => toggleLike(video.videoId));
  elements.watchPanel.querySelector('[data-action="watch-later"]').addEventListener('click', () => toggleWatchLater(video.videoId));
  elements.watchPanel.querySelector('#commentForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const author = document.getElementById('commentAuthor').value.trim();
    const text = document.getElementById('commentText').value.trim();
    if (!author || !text) return;
    addComment(video.videoId, author, text);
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

function incrementViewCount(videoId) {
  const current = state.views[videoId] || 0;
  const next = current + 1;
  state.views[videoId] = next;
  set(ref(db, `views/${videoId}`), next);
}

function getVideoViews(videoId) {
  return state.views[videoId] || 0;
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
  console.error(error);
}

function toArray(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  return Object.values(value);
}
