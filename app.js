/* ==========================================================================
   SmartMatch Application Logic  —  Clean v4.0
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    if (typeof booksData === 'undefined' || typeof moviesData === 'undefined' || typeof gamesData === 'undefined') {
        console.error('Data files failed to load. Ensure data.js is generated and referenced.');
        return;
    }

    /* -----------------------------------------------------------------------
       APP STATE
    ----------------------------------------------------------------------- */
    const state = {
        activeTab: 'tab-chatbot',
        profile:   { name: '', favGenre: '', apiKey: '', loaded: false },
        favorites: [],
        searchQuery: '',
        exploreCategory: 'all',
        filterGenre: 'all',
        filterLanguage: 'all',
        filterMood: 'all',
        sortBy: 'title-asc',
        currentPage: 1,
        itemsPerPage: 12,
        selectedRollMood: '',
        isRolling: false,
        chatContext: {
            rawQuery:   '',
            shownTitles: new Set(),
            hasSearched: false,
            lastType:    ''   // 'recommendation' | 'bundle' | 'title'
        },
        chatHistory: [],   // Full multi-turn conversation history for Gemini
        summaryCache: {}  // Cache AI-generated summaries by title
    };

    /* -----------------------------------------------------------------------
       LOOKUP TABLES
    ----------------------------------------------------------------------- */
    const moodTable = [
        { keyword: 'dark',         genre1: 'Drama',           genre2: 'Science Fiction', gameGenre: 'Intense' },
        { keyword: 'chill',        genre1: 'Comedy',          genre2: 'Puzzle',          gameGenre: 'Casual'  },
        { keyword: 'adventurous',  genre1: 'Fantasy',         genre2: 'RPG',             gameGenre: 'Casual'  },
        { keyword: 'funny',        genre1: 'Comedy',          genre2: 'Light',           gameGenre: 'Casual'  },
        { keyword: 'romantic',     genre1: 'Drama',           genre2: 'Fantasy',         gameGenre: 'Casual'  },
        { keyword: 'thrilling',    genre1: 'Action',          genre2: 'FPS',             gameGenre: 'Intense' },
        { keyword: 'mind-bending', genre1: 'Science Fiction', genre2: 'Strategy',        gameGenre: 'Intense' },
        { keyword: 'scary',        genre1: 'Drama',           genre2: 'Science Fiction', gameGenre: 'Intense' },
        { keyword: 'happy',        genre1: 'Comedy',          genre2: 'Fantasy',         gameGenre: 'Casual'  },
        { keyword: 'sad',          genre1: 'Drama',           genre2: 'Non-Fiction',     gameGenre: 'Casual'  },
        { keyword: 'exciting',     genre1: 'Action',          genre2: 'FPS',             gameGenre: 'Intense' },
        { keyword: 'relaxed',      genre1: 'Comedy',          genre2: 'Puzzle',          gameGenre: 'Casual'  }
    ];

    const genreKeywords = ['fantasy', 'science fiction', 'sci-fi', 'non-fiction', 'drama', 'action', 'comedy', 'rpg', 'fps', 'puzzle', 'strategy'];

    const greetings      = ['hi', 'hello', 'hey', 'hola', 'greetings', 'sup', 'yo'];
    const thankYouPhrases= ['thanks', 'thank you', 'ty', 'thx', 'nice', 'great', 'awesome', 'cool'];
    const helpPhrases    = ['help', 'what can you do', 'how does this work', 'what do you do'];
    const showMoreTriggers = ['show more', 'more results', 'give me more', 'more please', 'more options', 'next', 'show next', 'different', 'another'];

    const greetingReplies = [
        "Hey there! 👋 Tell me your mood or what you feel like — a book, movie, or game — and I'll find the perfect match!",
        "Hi! 😊 I'm SmartMatch. Just describe how you're feeling (e.g. 'chill', 'adventurous', 'dark') and I'll suggest the best picks!",
        "Hello! ✨ Ready to discover something great? Tell me your mood and whether you want a Book, Movie, or Game!"
    ];
    const thankYouReplies = [
        "You're welcome! 😄 Ask me anything else — there are 3,000+ items to discover!",
        "Happy to help! 🎉 Type another mood or genre to get more recommendations.",
        "Glad you liked it! 🙌 Try 'dark movie' or 'chill Hindi book' for more!"
    ];

    /* -----------------------------------------------------------------------
       DOM ELEMENTS
    ----------------------------------------------------------------------- */
    const elements = {
        navButtons:               document.querySelectorAll('.nav-btn'),
        tabPanels:                document.querySelectorAll('.tab-panel'),
        profileWidget:            document.getElementById('profile-widget'),
        editProfileBtn:           document.getElementById('edit-profile-btn'),
        profileModal:             document.getElementById('profile-modal'),
        closeProfileModalBtn:     document.getElementById('close-profile-modal-btn'),
        profileForm:              document.getElementById('profile-form'),
        profileApiKeyInput:       document.getElementById('profile-api-key-input'),
        profileAvatarBtn:         document.getElementById('profile-avatar-btn'),
        aiBadge:                  document.getElementById('ai-badge'),
        chatbotStatusDesc:        document.getElementById('chatbot-status-desc'),
        chatbotForm:              document.getElementById('chatbot-form'),
        chatInputField:           document.getElementById('chat-input-field'),
        chatMessagesContainer:    document.getElementById('chat-messages-container'),
        clearChatBtn:             document.getElementById('clear-chat-btn'),
        suggestChips:             document.querySelectorAll('.suggest-chip'),
        moodCards:                document.querySelectorAll('.mood-card'),
        rollBundleBtn:            document.getElementById('roll-bundle-btn'),
        bundleRollerBox:          document.getElementById('bundle-roller-box'),
        reelBook:                 document.getElementById('reel-book'),
        reelMovie:                document.getElementById('reel-movie'),
        reelGame:                 document.getElementById('reel-game'),
        bundleResultsContainer:   document.getElementById('bundle-results-container'),
        librarySearchInput:       document.getElementById('library-search-input'),
        exploreCategoryTabs:      document.querySelectorAll('.category-tab'),
        filterGenre:              document.getElementById('filter-genre'),
        filterLanguage:           document.getElementById('filter-language'),
        filterMood:               document.getElementById('filter-mood'),
        sortBy:                   document.getElementById('sort-by'),
        filterLangGroup:          document.getElementById('filter-lang-group'),
        filterMoodGroup:          document.getElementById('filter-mood-group'),
        resultsCountText:         document.getElementById('results-count-text'),
        libraryResultsGrid:       document.getElementById('library-results-grid'),
        libraryPagination:        document.getElementById('library-pagination'),
        prevPageBtn:              document.getElementById('prev-page-btn'),
        nextPageBtn:              document.getElementById('next-page-btn'),
        paginationInfo:           document.getElementById('pagination-info'),
        statBooks:                document.getElementById('stat-count-books'),
        statMovies:               document.getElementById('stat-count-movies'),
        statGames:                document.getElementById('stat-count-games'),
        genreBarsContainer:       document.getElementById('genre-bars-container'),
        langBarsContainer:        document.getElementById('lang-bars-container'),
        favoritesContainer:       document.getElementById('favorites-list-container'),
        favCountBadge:            document.getElementById('fav-count-badge')
    };

    /* -----------------------------------------------------------------------
       AUTH GATE — User Profile System
       localStorage keys:
         smartmatch_users   = JSON array of user objects
         smartmatch_session = username of logged-in user (or 'guest')
    ----------------------------------------------------------------------- */
    const USERS_KEY   = 'smartmatch_users';
    const SESSION_KEY = 'smartmatch_session';

    function getUsers() {
        try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; }
        catch { return []; }
    }
    function saveUsers(users) {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    function findUser(username) {
        return getUsers().find(u => u.username.toLowerCase() === username.toLowerCase());
    }
    function getNow() {
        const d = new Date();
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        return `${d.getDate()}-${months[d.getMonth()]}-${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    }

    function setupAuthGate() {
        const gate          = document.getElementById('auth-gate');
        const appContainer  = document.getElementById('app-container');
        const loginForm     = document.getElementById('auth-login-form');
        const registerForm  = document.getElementById('auth-register-form');
        const adminForm     = document.getElementById('auth-admin-form');
        const guestBtn      = document.getElementById('auth-guest-btn');
        const loginError    = document.getElementById('login-error');
        const registerError = document.getElementById('register-error');
        const adminError    = document.getElementById('admin-gate-error');
        const tabBtns       = document.querySelectorAll('.auth-tab');

        if (!gate) return; // safety

        // Tab switching
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const target = btn.getAttribute('data-auth-tab');
                loginForm.classList.toggle('active', target === 'login');
                registerForm.classList.toggle('active', target === 'register');
                if (adminForm) adminForm.classList.toggle('active', target === 'admin');
                loginError.textContent = '';
                registerError.textContent = '';
                if (adminError) adminError.textContent = '';
            });
        });

        // LOGIN
        loginForm.addEventListener('submit', e => {
            e.preventDefault();
            const username = document.getElementById('login-username').value.trim();
            const password = document.getElementById('login-password').value;
            loginError.textContent = '';

            if (!username || !password) {
                loginError.textContent = 'Please fill in all fields.';
                return;
            }

            const user = findUser(username);
            if (!user) {
                loginError.textContent = 'Username not found. Please register first.';
                return;
            }
            if (user.password !== password) {
                loginError.textContent = 'Incorrect password.';
                return;
            }

            // Update last login
            const users = getUsers();
            const idx = users.findIndex(u => u.username.toLowerCase() === username.toLowerCase());
            if (idx !== -1) {
                users[idx].lastLogin = getNow();
                saveUsers(users);
            }

            // Set session
            localStorage.setItem(SESSION_KEY, user.username);
            enterApp(user);
        });

        // REGISTER
        registerForm.addEventListener('submit', e => {
            e.preventDefault();
            const username    = document.getElementById('reg-username').value.trim();
            const password    = document.getElementById('reg-password').value;
            const passConfirm = document.getElementById('reg-password-confirm').value;
            const genre       = document.getElementById('reg-genre').value;
            const category    = document.getElementById('reg-category').value;
            registerError.textContent = '';

            if (username.length < 3) {
                registerError.textContent = 'Username must be at least 3 characters.';
                return;
            }
            if (findUser(username)) {
                registerError.textContent = `Username "${username}" is already taken.`;
                return;
            }
            if (password.length < 4) {
                registerError.textContent = 'Password must be at least 4 characters.';
                return;
            }
            if (password !== passConfirm) {
                registerError.textContent = 'Passwords do not match.';
                return;
            }

            const newUser = {
                username,
                password,
                favGenre: genre,
                favCategory: category,
                totalRecs: 0,
                lastLogin: getNow(),
                createdAt: getNow()
            };

            const users = getUsers();
            users.push(newUser);
            saveUsers(users);

            localStorage.setItem(SESSION_KEY, username);
            enterApp(newUser);
        });

        // ADMIN
        if (adminForm) {
            adminForm.addEventListener('submit', e => {
                e.preventDefault();
                const password = document.getElementById('admin-gate-password').value;
                if (password === 'admin123') {
                    enterAdminApp();
                } else {
                    adminError.textContent = 'Incorrect admin password.';
                }
            });
        }

        // GUEST
        guestBtn.addEventListener('click', () => {
            localStorage.setItem(SESSION_KEY, '__guest__');
            enterApp(null);
        });
    }

    function enterAdminApp() {
        const gate = document.getElementById('auth-gate');
        const adminSection = document.getElementById('admin-dashboard-section');
        const appContainer = document.getElementById('app-container');
        
        gate.style.display = 'none';
        appContainer.style.display = 'none';
        adminSection.style.display = 'flex';
        
        // Setup the admin panel if not already done
        if (!window.adminSetupDone) {
            setupStatsDashboard();
            window.adminSetupDone = true;
        }
        
        // Trigger initial render
        const activeAdminTab = document.querySelector('.admin-tab.active');
        if (activeAdminTab) activeAdminTab.click();
    }

    function enterApp(user) {
        const gate         = document.getElementById('auth-gate');
        const appContainer = document.getElementById('app-container');

        if (user) {
            // Logged-in user
            state.profile = {
                name:        user.username,
                favGenre:    user.favGenre,
                favCategory: user.favCategory || 'Books',
                totalRecs:   user.totalRecs || 0,
                lastLogin:   user.lastLogin || '',
                apiKey:      '',
                loaded:      true,
                isGuest:     false
            };
            // Load previously saved API key if any
            const savedProfile = localStorage.getItem('smartmatch_profile');
            if (savedProfile) {
                try {
                    const sp = JSON.parse(savedProfile);
                    if (sp.name === user.username && sp.apiKey) {
                        state.profile.apiKey = sp.apiKey;
                    }
                } catch {}
            }
        } else {
            // Guest mode
            state.profile = {
                name: 'Guest',
                favGenre: 'Fantasy',
                favCategory: 'Books',
                totalRecs: 0,
                lastLogin: '',
                apiKey: '',
                loaded: false,
                isGuest: true
            };
        }

        gate.style.display = 'none';
        appContainer.style.display = '';
        initApp();
    }

    function logoutUser() {
        localStorage.removeItem(SESSION_KEY);
        // Reset state
        state.profile = { name: '', favGenre: '', apiKey: '', loaded: false };
        // Show gate again
        const gate         = document.getElementById('auth-gate');
        const appContainer = document.getElementById('app-container');
        gate.style.display = '';
        appContainer.style.display = 'none';
        // Clear form fields
        const fields = ['login-username','login-password','reg-username','reg-password','reg-password-confirm'];
        fields.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
        const errs = ['login-error','register-error'];
        errs.forEach(id => { const el = document.getElementById(id); if (el) el.textContent = ''; });
    }

    function incrementRecCount() {
        if (state.profile.loaded && !state.profile.isGuest) {
            state.profile.totalRecs = (state.profile.totalRecs || 0) + 1;
            // Persist to users array
            const users = getUsers();
            const idx = users.findIndex(u => u.username.toLowerCase() === state.profile.name.toLowerCase());
            if (idx !== -1) {
                users[idx].totalRecs = state.profile.totalRecs;
                saveUsers(users);
            }
        }
    }

    function deleteCurrentAccount() {
        if (state.profile.isGuest || !state.profile.loaded) return;
        const users = getUsers().filter(u => u.username.toLowerCase() !== state.profile.name.toLowerCase());
        saveUsers(users);
        // Also clear the profile key
        localStorage.removeItem('smartmatch_profile');
        logoutUser();
    }

    function changeUserPassword(oldPass, newPass) {
        const users = getUsers();
        const idx = users.findIndex(u => u.username.toLowerCase() === state.profile.name.toLowerCase());
        if (idx === -1) return false;
        if (users[idx].password !== oldPass) return false;
        users[idx].password = newPass;
        saveUsers(users);
        return true;
    }

    function updateUserField(field, value) {
        if (state.profile.isGuest || !state.profile.loaded) return;
        state.profile[field] = value;
        const users = getUsers();
        const idx = users.findIndex(u => u.username.toLowerCase() === state.profile.name.toLowerCase());
        if (idx !== -1) {
            users[idx][field] = value;
            saveUsers(users);
        }
    }

    /* -----------------------------------------------------------------------
       1. INIT — checks session then enters app or shows gate
    ----------------------------------------------------------------------- */
    function init() {
        setupAuthGate();

        // Check for existing session
        const session = localStorage.getItem(SESSION_KEY);
        if (session === '__guest__') {
            enterApp(null);
        } else if (session) {
            const user = findUser(session);
            if (user) {
                enterApp(user);
            } else {
                // Stale session
                localStorage.removeItem(SESSION_KEY);
            }
        }
        // If no session, gate is already visible
    }

    function initApp() {
        const safeCall = (fn, name) => {
            try {
                fn();
            } catch (e) {
                console.error("Error during " + name + ":", e);
            }
        };

        safeCall(loadUserProfile, "loadUserProfile");
        safeCall(loadFavorites, "loadFavorites");
        safeCall(setupNavigation, "setupNavigation");
        safeCall(setupProfileEvents, "setupProfileEvents");
        safeCall(setupChatbot, "setupChatbot");
        safeCall(setupBundleRoller, "setupBundleRoller");
        safeCall(setupExploreLibrary, "setupExploreLibrary");
        safeCall(setupStatsDashboard, "setupStatsDashboard");
        safeCall(updateFavoritesSidebar, "updateFavoritesSidebar");
        safeCall(setupDetailedInsights, "setupDetailedInsights");
    }

    function setupNavigation() {
        elements.navButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.getAttribute('data-target');
                elements.navButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                elements.tabPanels.forEach(panel => {
                    panel.classList.remove('active');
                    if (panel.id === targetId) panel.classList.add('active');
                });
                state.activeTab = targetId;
                if (targetId === 'tab-dashboard') animateDashboardProgressBars();
            });
        });
    }

    /* -----------------------------------------------------------------------
       2. PROFILE
    ----------------------------------------------------------------------- */
    function loadUserProfile() {
        // Profile is already set by enterApp() from auth gate
        // Just sync the API key from legacy storage if needed
        if (state.profile.loaded && !state.profile.apiKey) {
            const saved = localStorage.getItem('smartmatch_profile');
            if (saved) {
                try {
                    const sp = JSON.parse(saved);
                    if (sp.name === state.profile.name && sp.apiKey) {
                        state.profile.apiKey = sp.apiKey;
                    }
                } catch {}
            }
        }
        updateHeaderProfileUI();
    }

    function saveUserProfile(name, favGenre, apiKey) {
        state.profile.name = name;
        state.profile.favGenre = favGenre;
        state.profile.apiKey = apiKey;
        state.profile.loaded = true;
        // Save API key to legacy storage for compatibility
        localStorage.setItem('smartmatch_profile', JSON.stringify(state.profile));
        // Update user record
        if (!state.profile.isGuest) {
            updateUserField('favGenre', favGenre);
        }
        updateHeaderProfileUI();
    }

    function updateHeaderProfileUI() {
        const welcomeText = elements.profileWidget.querySelector('.welcome-text');
        if (state.profile.loaded) {
            welcomeText.textContent = `Welcome, ${state.profile.name}`;
            elements.editProfileBtn.textContent = 'Edit Persona';
            elements.profileAvatarBtn.textContent = state.profile.name.charAt(0).toUpperCase();
        } else if (state.profile.isGuest) {
            welcomeText.textContent = 'Welcome, Guest';
            elements.editProfileBtn.textContent = 'Setup Profile';
            elements.profileAvatarBtn.textContent = '👤';
        } else {
            welcomeText.textContent = 'Welcome, Guest';
            elements.editProfileBtn.textContent = 'Setup Profile';
            elements.profileAvatarBtn.textContent = '👤';
        }

        // Update AI status badge and description
        const statusDot = document.getElementById('chatbot-status-dot');
        if (state.profile.apiKey && state.profile.apiKey.trim() !== '') {
            if (elements.aiBadge) {
                elements.aiBadge.className = 'ai-status-badge mode-ai';
                elements.aiBadge.textContent = 'Real AI';
            }
            if (elements.chatbotStatusDesc) {
                elements.chatbotStatusDesc.textContent = 'Powered by Gemini AI';
            }
            if (statusDot) {
                statusDot.className = 'status-dot online';
            }
        } else {
            if (elements.aiBadge) {
                elements.aiBadge.className = 'ai-status-badge mode-local';
                elements.aiBadge.textContent = 'Local Mode';
            }
            if (elements.chatbotStatusDesc) {
                elements.chatbotStatusDesc.textContent = 'Running locally using keyword filters';
            }
        }
    }

    function setupProfileEvents() {
        elements.editProfileBtn.addEventListener('click', openProfileModal);
        elements.profileAvatarBtn.addEventListener('click', openProfileModal);
        elements.closeProfileModalBtn.addEventListener('click', closeProfileModal);
        
        elements.profileForm.addEventListener('submit', e => {
            e.preventDefault();
            let apiKey = elements.profileApiKeyInput.value.trim();
            
            // Sanitize API Key
            if (apiKey.toLowerCase() === 'undefined' || apiKey.toLowerCase() === 'null') {
                apiKey = '';
            }
            
            if (apiKey && !apiKey.startsWith('AIzaSy')) {
                alert("⚠️ Warning: Gemini API Keys from Google AI Studio usually start with 'AIzaSy'. Please verify that you copied the correct key if AI features fail.");
            }
            
            saveUserProfile(state.profile.name, state.profile.favGenre, apiKey);
            closeProfileModal();
            if (apiKey) {
                addBotMessage(`API Key updated! 🚀 SmartMatch Assistant is now in <strong>Real AI Mode</strong>.`);
            } else {
                addBotMessage(`Settings updated! 🎯 SmartMatch is running in <strong>Local Heuristic Mode</strong>.`);
            }
        });

        // Delete button
        const deleteBtn = document.getElementById('dash-delete-btn');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', () => {
                if (state.profile.isGuest) {
                    alert("Guest accounts cannot be deleted.");
                    return;
                }
                if (confirm('Are you sure you want to delete your account permanently? This cannot be undone.')) {
                    closeProfileModal();
                    deleteCurrentAccount();
                }
            });
        }

        // Logout button
        const logoutBtn = document.getElementById('dash-logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                closeProfileModal();
                logoutUser();
            });
        }
    }

    function openProfileModal() {
        if (state.profile.loaded) {
            document.getElementById('dash-username').textContent = state.profile.name || 'Guest';
            document.getElementById('dash-genre').textContent = state.profile.favGenre || 'Fantasy';
            document.getElementById('dash-category').textContent = state.profile.favCategory || 'Books';
            document.getElementById('dash-recs').textContent = state.profile.totalRecs || '0';
            document.getElementById('dash-login').textContent = state.profile.lastLogin || 'Never';
            elements.profileApiKeyInput.value = state.profile.apiKey || '';
        }
        elements.profileModal.style.display = 'flex';
    }

    function closeProfileModal() {
        elements.profileModal.style.display = 'none';
    }

    /* -----------------------------------------------------------------------
       3. FAVORITES
    ----------------------------------------------------------------------- */
    function loadFavorites() {
        const saved = localStorage.getItem('smartmatch_favorites');
        if (saved) { try { state.favorites = JSON.parse(saved); } catch (e) { state.favorites = []; } }
    }

    function saveFavorites() {
        localStorage.setItem('smartmatch_favorites', JSON.stringify(state.favorites));
        updateFavoritesSidebar();
        if (state.activeTab === 'tab-explore') renderLibraryItems();
    }

    function toggleFavorite(item, type) {
        const key   = `${type}-${item.title}`;
        const index = state.favorites.findIndex(f => f.key === key);
        if (index > -1) {
            state.favorites.splice(index, 1);
        } else {
            state.favorites.push({
                key, title: item.title, type,
                meta: type === 'game' ? item.genre : (item.author_or_director || item.genre)
            });
        }
        saveFavorites();
    }

    function isFavorited(title, type) {
        return state.favorites.some(f => f.key === `${type}-${title}`);
    }

    function updateFavoritesSidebar() {
        elements.favCountBadge.textContent = state.favorites.length;
        if (state.favorites.length === 0) {
            elements.favoritesContainer.innerHTML = '<li class="empty-list-msg">No favorites added yet.</li>';
            return;
        }
        elements.favoritesContainer.innerHTML = '';
        state.favorites.forEach(fav => {
            const li = document.createElement('li');
            const icon = fav.type === 'movie' ? '🎬' : (fav.type === 'game' ? '🎮' : '📘');
            li.innerHTML = `
                <div class="fav-info" title="${fav.title} (${fav.type})">
                    <span class="fav-icon">${icon}</span>
                    <span class="fav-title"><strong>${fav.title}</strong></span>
                </div>
                <button class="remove-fav-btn" data-key="${fav.key}" aria-label="Remove favorite">&times;</button>
            `;
            li.querySelector('.remove-fav-btn').addEventListener('click', () => {
                state.favorites = state.favorites.filter(f => f.key !== fav.key);
                saveFavorites();
            });
            elements.favoritesContainer.appendChild(li);
        });
    }

    /* -----------------------------------------------------------------------
       4. CHATBOT
    ----------------------------------------------------------------------- */
    function setupChatbot() {
        elements.chatbotForm.addEventListener('submit', e => {
            e.preventDefault();
            const query = elements.chatInputField.value.trim();
            if (!query) return;
            addUserMessage(query);
            elements.chatInputField.value = '';
            const tip = showTypingIndicator();
            const delay = 700 + Math.random() * 500;
            setTimeout(() => { tip.remove(); processChatQuery(query); }, delay);
        });

        elements.clearChatBtn.addEventListener('click', () => {
            elements.chatMessagesContainer.innerHTML = '';
            state.chatHistory = [];  // Reset conversation memory
            state.chatContext.shownTitles = new Set();
            addBotMessage("Chat cleared! 🧹 I've forgotten our conversation. Start fresh — what are you in the mood for?");
        });

        elements.suggestChips.forEach(chip => {
            chip.addEventListener('click', () => {
                elements.chatInputField.value = chip.getAttribute('data-prompt');
                elements.chatbotForm.requestSubmit();
            });
        });
    }

    // ---- Message rendering ----
    function addUserMessage(text) {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const msg = document.createElement('div');
        msg.classList.add('message', 'user-message', 'message-enter');
        const safe = text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        msg.innerHTML = `${safe}<span class="chat-timestamp">${now}</span>`;
        elements.chatMessagesContainer.appendChild(msg);
        scrollToBottom();
    }

    function addBotMessage(htmlContent, animate = true) {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const wrapper = document.createElement('div');
        wrapper.classList.add('bot-message-wrapper');
        if (animate) wrapper.classList.add('message-enter');
        wrapper.innerHTML = `
            <div class="bot-avatar-icon">✨</div>
            <div class="message bot-message">
                ${htmlContent}
                <span class="chat-timestamp">${now}</span>
            </div>
        `;
        elements.chatMessagesContainer.appendChild(wrapper);
        scrollToBottom();
        return wrapper.querySelector('.bot-message');
    }

    function showTypingIndicator() {
        const wrapper = document.createElement('div');
        wrapper.classList.add('bot-message-wrapper', 'message-enter');
        wrapper.innerHTML = `
            <div class="bot-avatar-icon">✨</div>
            <div class="message bot-message typing-indicator-msg">
                <div class="typing-dots"><span></span><span></span><span></span></div>
            </div>
        `;
        elements.chatMessagesContainer.appendChild(wrapper);
        scrollToBottom();
        return wrapper;
    }

    function scrollToBottom() {
        elements.chatMessagesContainer.scrollTop = elements.chatMessagesContainer.scrollHeight;
    }

    // ---- Helpers ----
    function getCreator(item, type) {
        return type === 'game' ? (item.platform || '') : (item.author_or_director || '');
    }
    function getMoodStr(item) {
        return item.mood || item.mood_tags || '';
    }

    function buildResultCard(item, type, aiSummary) {
        incrementRecCount(); // Track recommendation count
        const isFav     = isFavorited(item.title, type);
        const creator   = getCreator(item, type);
        const moodStr   = getMoodStr(item);
        const icon      = type === 'book' ? '📖' : (type === 'movie' ? '🎬' : '🎮');
        const creLabel  = type === 'book' ? 'By' : (type === 'movie' ? 'Dir.' : 'Platform');
        const ratingVal = (type !== 'game' && item.rating) ? item.rating : '';

        const langPill   = item.language ? `<span class="chat-tag lang-tag">🌐 ${item.language}</span>` : '';
        const moodPill   = moodStr       ? `<span class="chat-tag mood-tag">${moodStr}</span>` : '';
        const genrePill  = item.genre    ? `<span class="chat-tag genre-tag">${item.genre}</span>` : '';
        const ratingPill = ratingVal     ? `<span class="chat-tag rating-tag">⭐ ${ratingVal}</span>` : '';

        // If we already have a cached or passed-in summary, show it pre-loaded
        const existingSummary = aiSummary || state.summaryCache[item.title] || '';
        if (aiSummary && !state.summaryCache[item.title]) {
            state.summaryCache[item.title] = aiSummary;
        }

        const summaryHtml = existingSummary
            ? `<div class="ai-summary-section">
                   <span class="ai-summary-badge">✨ AI Summary</span>
                   <p class="ai-summary-text">${existingSummary}</p>
               </div>`
            : `<div class="ai-summary-container" data-title="${item.title.replace(/"/g, '&quot;')}" data-type="${type}" data-creator="${(creator || '').replace(/"/g, '&quot;')}" data-genre="${item.genre || ''}" data-lang="${item.language || ''}">
                   <button class="btn-ai-summary"><span class="btn-ai-sparkle">✨</span> Get AI Summary</button>
               </div>`;

        return `
        <div class="chat-result-card">
            <div class="chat-result-main">
                <div class="chat-result-header">
                    <span class="chat-result-icon">${icon}</span>
                    <div>
                        <h4 class="chat-result-title">${item.title}</h4>
                        <p class="chat-result-creator">${creLabel}: <strong>${creator || 'N/A'}</strong></p>
                    </div>
                </div>
                <div class="chat-result-tags">${genrePill}${moodPill}${langPill}${ratingPill}</div>
                ${summaryHtml}
            </div>
            <button class="btn-card-fav ${isFav ? 'active' : ''}"
                    data-title="${item.title}" data-type="${type}"
                    aria-label="${isFav ? 'Remove from' : 'Add to'} favorites">
                ${isFav ? '❤️' : '🤍'}
            </button>
        </div>`;
    }

    function bindFavButtons(msgEl) {
        msgEl.querySelectorAll('.btn-card-fav').forEach(btn => {
            btn.addEventListener('click', () => {
                const t = btn.getAttribute('data-title');
                const ty = btn.getAttribute('data-type');
                let found = null;
                if (ty === 'book')  found = booksData.find(x => x.title === t);
                if (ty === 'movie') found = moviesData.find(x => x.title === t);
                if (ty === 'game')  found = gamesData.find(x => x.title === t);
                if (found) {
                    toggleFavorite(found, ty);
                    btn.classList.toggle('active');
                    btn.textContent = btn.classList.contains('active') ? '❤️' : '🤍';
                }
            });
        });

        // Bind AI Summary buttons
        msgEl.querySelectorAll('.btn-ai-summary').forEach(btn => {
            btn.addEventListener('click', () => {
                const container = btn.closest('.ai-summary-container');
                const title   = container.getAttribute('data-title');
                const type    = container.getAttribute('data-type');
                const creator = container.getAttribute('data-creator');
                const genre   = container.getAttribute('data-genre');
                const lang    = container.getAttribute('data-lang');
                fetchAISummary(container, title, type, creator, genre, lang);
            });
        });
    }

    // Generate a smart local summary — no API key needed
    function generateLocalSummary(title, type, creator, genre, lang) {
        const moodMap = {
            'Light': ['charming', 'delightful', 'feel-good', 'heartwarming', 'uplifting'],
            'Serious': ['gripping', 'thought-provoking', 'intense', 'powerful', 'profound'],
            'Intense': ['thrilling', 'adrenaline-pumping', 'riveting', 'breathtaking', 'pulse-pounding'],
            'Casual': ['relaxing', 'enjoyable', 'laid-back', 'fun', 'entertaining']
        };
        const genreIntros = {
            'Fantasy': [`Set in a richly imagined world of magic and wonder,`, `Weaving an epic tapestry of sorcery and legend,`, `In a realm where magic shapes destiny,`],
            'Sci-Fi': [`Exploring the frontiers of science and imagination,`, `Set against a breathtaking futuristic backdrop,`, `In a universe where technology defies boundaries,`],
            'Action': [`Packed with explosive set-pieces and relentless energy,`, `A high-octane thrill ride from start to finish,`, `With jaw-dropping action sequences at every turn,`],
            'Comedy': [`Bursting with wit, humor, and irresistible charm,`, `A laugh-out-loud experience that never misses a beat,`, `Blending sharp humor with genuine heart,`],
            'Horror': [`Drenched in atmosphere and spine-tingling dread,`, `A masterclass in tension and psychological terror,`, `Lurking beneath the surface is a nightmare waiting to unfold,`],
            'Romance': [`A sweeping love story filled with passion and emotion,`, `Capturing the complexities of love with tender grace,`, `An unforgettable journey through the highs and lows of love,`],
            'Mystery': [`A labyrinth of clues, red herrings, and shocking twists,`, `Keeping you guessing until the very last page,`, `A brilliantly crafted puzzle wrapped in suspense,`],
            'Drama': [`A deeply moving exploration of the human condition,`, `Rich with emotion and unforgettable characters,`, `A poignant story that lingers long after the final scene,`],
            'Thriller': [`An edge-of-your-seat experience with relentless suspense,`, `A pulse-pounding narrative that never lets go,`, `Twists and turns that will keep you breathless,`],
            'RPG': [`An expansive adventure offering hundreds of hours of exploration,`, `A rich, character-driven journey through a living world,`, `Build your legend in a world full of choices and consequence,`],
            'FPS': [`Fast-paced gunplay meets tactical precision,`, `An adrenaline-fueled combat experience,`, `Intense firefights in meticulously designed arenas,`],
            'Puzzle': [`A cerebral challenge that rewards creative thinking,`, `Elegantly designed puzzles that are endlessly satisfying,`, `A mind-bending experience that sharpens your wits,`],
            'Strategy': [`Command armies and shape civilizations,`, `A deep strategic experience that rewards careful planning,`, `Every decision matters in this intricate game of wits,`],
            'Simulation': [`An incredibly detailed recreation of real-world systems,`, `Immerse yourself in a stunningly realistic experience,`, `A sandbox of endless possibilities and creativity,`],
            'Adventure': [`An unforgettable journey through stunning landscapes,`, `Exploration and discovery at every turn,`, `A grand adventure that captures the spirit of wonder,`],
            'Sports': [`Capturing the thrill of competition with stunning realism,`, `The roar of the crowd, the pressure of the moment,`, `An authentic sports experience that puts you in the game,`]
        };
        const typeVerbs = { 'book': 'read', 'movie': 'watch', 'game': 'play' };
        const typeNouns = { 'book': 'book', 'movie': 'film', 'game': 'game' };
        const pick = arr => arr[Math.floor(Math.random() * arr.length)];

        // Find item in data for extra fields (mood, rating, summary, platform)
        let item = null;
        if (type === 'book') item = (typeof booksData !== 'undefined' ? booksData : []).find(b => b.title === title);
        else if (type === 'movie') item = (typeof moviesData !== 'undefined' ? moviesData : []).find(m => m.title === title);
        else if (type === 'game') item = (typeof gamesData !== 'undefined' ? gamesData : []).find(g => g.title === title);

        // Games already have summaries
        if (type === 'game' && item && item.summary) {
            return item.summary;
        }

        const mood = item ? (item.mood_tags || item.mood || '') : '';
        const rating = item ? (item.rating || '') : '';
        const g = genre || (item ? item.genre : '') || '';
        const c = creator || (item ? item.author_or_director : '') || '';

        const moodAdj = moodMap[mood] ? pick(moodMap[mood]) : pick(['captivating', 'remarkable', 'compelling', 'extraordinary']);
        const intro = genreIntros[g] ? pick(genreIntros[g]) : `A ${moodAdj} ${typeNouns[type] || 'experience'} that stands out from the crowd,`;

        let sentences = [intro];

        if (c) {
            const creatorPhrases = [
                `"${title}" by ${c} delivers a truly ${moodAdj} experience.`,
                `Brought to life by the vision of ${c}, "${title}" is nothing short of ${moodAdj}.`,
                `${c} crafts a ${moodAdj} masterpiece with "${title}".`
            ];
            sentences.push(pick(creatorPhrases));
        } else {
            sentences.push(`"${title}" delivers a truly ${moodAdj} experience that captivates from the very beginning.`);
        }

        if (g) {
            const genrePhrases = [
                `Fans of ${g} will find everything they love here, elevated to new heights.`,
                `It pushes the boundaries of the ${g} genre with fresh ideas and brilliant execution.`,
                `A standout entry in the ${g} genre that sets a new standard.`
            ];
            sentences.push(pick(genrePhrases));
        }

        if (mood) {
            const moodPhrases = [
                `The ${mood.toLowerCase()} tone creates an atmosphere that draws you in completely.`,
                `With its ${mood.toLowerCase()} approach, it strikes the perfect balance between substance and entertainment.`,
                `The ${mood.toLowerCase()} mood permeates every moment, creating an unforgettable atmosphere.`
            ];
            sentences.push(pick(moodPhrases));
        }

        const closers = [
            `Whether you're a longtime fan or a newcomer, this is a must-${typeVerbs[type] || 'experience'}.`,
            `Highly recommended for anyone looking for their next great ${typeVerbs[type] || 'experience'}.`,
            `Don't miss this — it's one of the best ${typeNouns[type] || 'experience'}s you'll encounter.`,
            `A must-${typeVerbs[type] || 'have'} that earns its place among the greats.`
        ];
        sentences.push(pick(closers));

        return sentences.join(' ');
    }

    // Fetch/generate summary for a single item (local — no API needed)
    async function fetchAISummary(container, title, type, creator, genre, lang) {
        // Check cache first
        if (state.summaryCache[title]) {
            container.innerHTML = `<div class="ai-summary-section">
                <span class="ai-summary-badge">✨ Summary</span>
                <p class="ai-summary-text">${state.summaryCache[title]}</p>
            </div>`;
            return;
        }

        // Show loading shimmer briefly for effect
        container.innerHTML = `<div class="ai-summary-loading">
            <div class="summary-shimmer"></div>
            <div class="summary-shimmer short"></div>
        </div>`;

        // Small delay for the shimmer animation effect
        await new Promise(r => setTimeout(r, 600));

        const summaryText = generateLocalSummary(title, type, creator, genre, lang);

        // Cache it
        state.summaryCache[title] = summaryText;

        // Display
        container.innerHTML = `<div class="ai-summary-section">
            <span class="ai-summary-badge">✨ Summary</span>
            <p class="ai-summary-text">${summaryText}</p>
        </div>`;
    }

    function getCandidatesForAI(query) {
        const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
        
        const filterFn = (item) => {
            if (words.length === 0) return true;
            const title = (item.title || '').toLowerCase();
            const genre = (item.genre || '').toLowerCase();
            const mood = (item.mood || item.mood_tags || '').toLowerCase();
            const lang = (item.language || '').toLowerCase();
            const creator = (item.author_or_director || item.platform || '').toLowerCase();
            return words.some(word => 
                title.includes(word) || 
                genre.includes(word) || 
                mood.includes(word) || 
                lang.includes(word) ||
                creator.includes(word)
            );
        };

        let candBooks = booksData.filter(filterFn);
        let candMovies = moviesData.filter(filterFn);
        let candGames = gamesData.filter(filterFn);

        const fav = (state.profile.favGenre || 'Fantasy').toLowerCase();
        if (candBooks.length < 10) {
            const extra = booksData.filter(b => b.genre.toLowerCase().includes(fav) && !candBooks.includes(b));
            candBooks = candBooks.concat(extra.slice(0, 15 - candBooks.length));
        }
        if (candMovies.length < 10) {
            const extra = moviesData.filter(m => m.genre.toLowerCase().includes(fav) && !candMovies.includes(m));
            candMovies = candMovies.concat(extra.slice(0, 15 - candMovies.length));
        }
        if (candGames.length < 10) {
            const extra = gamesData.filter(g => g.genre.toLowerCase().includes(fav) && !candGames.includes(g));
            candGames = candGames.concat(extra.slice(0, 10 - candGames.length));
        }

        return {
            books: candBooks.slice(0, 15),
            movies: candMovies.slice(0, 15),
            games: candGames.slice(0, 10)
        };
    }

    async function processChatQueryWithGemini(text, isShowMore = false) {
        if (!isShowMore) {
            state.chatContext.shownTitles = new Set();
            state.chatContext.rawQuery = text;
        }

        // Add user message to conversation history
        state.chatHistory.push({ role: 'user', parts: [{ text }] });

        // Get relevant candidates from dataset for context
        const candidates = getCandidatesForAI(text);
        const datasetContext = [
            `BOOKS: ${candidates.books.slice(0,12).map(b => `"${b.title}" by ${b.author_or_director} [${b.genre}, ${b.mood_tags||b.mood}, ${b.language}]`).join(' | ')}`,
            `MOVIES: ${candidates.movies.slice(0,12).map(m => `"${m.title}" dir. ${m.author_or_director} [${m.genre}, ${m.mood_tags||m.mood}, ${m.language}]`).join(' | ')}`,
            `GAMES: ${candidates.games.slice(0,8).map(g => `"${g.title}" [${g.genre}, ${g.platform}, ${g.mood_tags||g.mood}]`).join(' | ')}`
        ].join('\n');

        // System instruction — defines SmartMatch's full personality
        const systemInstruction = `You are SmartMatch ✨, a friendly, witty, and knowledgeable AI assistant for the SmartMatch app — a recommendation platform for Books, Movies, and Games.

User name: ${state.profile.name || 'Guest'} | Favorite genre: ${state.profile.favGenre || 'unspecified'}

You can:
- Chat naturally about anything (movies, books, games, general topics, feelings, opinions)
- Recommend items from the database provided below
- Remember the full conversation context above
- Engage with follow-up questions just like a real conversation

IMPORTANT RULES:
1. If the user asks for recommendations, ONLY pick items from the database list below. Never invent titles.
2. If they are just chatting (asking opinions, saying hi, asking general questions), respond conversationally — no need for database items.
3. For each recommendation, include a short creative AI-generated summary (1-2 sentences) describing what makes that item interesting/unique. Be descriptive and engaging.
4. Always respond in this exact JSON format — nothing else:
{
  "type": "recommendation" | "conversation",
  "message": "Your warm, natural reply here. Can include HTML like <strong>, <em>, <br>.",
  "recommendations": [{"title": "exact title", "type": "book|movie|game", "summary": "A 1-2 sentence creative AI description of this item."}]
}

Current database items relevant to this conversation:
${datasetContext}`;

        // Build conversation contents array (multi-turn history)
        const contents = state.chatHistory.map((h, idx) => {
            // Inject system context into the first user message
            if (idx === 0 && h.role === 'user') {
                return { role: 'user', parts: [{ text: systemInstruction + '\n\nUser says: ' + h.parts[0].text }] };
            }
            return h;
        });

        try {
            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': state.profile.apiKey },
                    body: JSON.stringify({
                        contents,
                        generationConfig: { responseMimeType: 'application/json', temperature: 0.85 }
                    })
                }
            );

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(`${response.status}: ${errData.error?.message || response.statusText}`);
            }

            const data = await response.json();
            const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!rawText) throw new Error('Empty response from Gemini.');

            // Parse AI response
            let aiResponse;
            try { aiResponse = JSON.parse(rawText); }
            catch (e) { aiResponse = { type: 'conversation', message: rawText, recommendations: [] }; }

            // Add AI reply to history
            state.chatHistory.push({ role: 'model', parts: [{ text: rawText }] });

            // Cap history to last 20 turns (to avoid token overflow)
            if (state.chatHistory.length > 20) {
                state.chatHistory = state.chatHistory.slice(-20);
            }

            // Build display HTML
            let html = `<p>${aiResponse.message || 'Here you go!'}</p>`;

            // If recommendations, find & display cards
            if (aiResponse.type === 'recommendation' && Array.isArray(aiResponse.recommendations) && aiResponse.recommendations.length > 0) {
                const results = [];
                aiResponse.recommendations.forEach(rec => {
                    const tl = (rec.title || '').toLowerCase().trim();
                    let found = null;
                    if (rec.type === 'book')  found = booksData.find(b  => b.title.toLowerCase().trim() === tl);
                    if (rec.type === 'movie') found = moviesData.find(m => m.title.toLowerCase().trim() === tl);
                    if (rec.type === 'game')  found = gamesData.find(g  => g.title.toLowerCase().trim() === tl);
                    if (found) results.push({ item: found, type: rec.type, summary: rec.summary || '' });
                });
                results.forEach(r => { html += buildResultCard(r.item, r.type, r.summary); });
                if (results.length === 0) {
                    html += `<p style="opacity:0.7;font-style:italic">I couldn't match those exact titles — try rephrasing!</p>`;
                }
                const msgEl = addBotMessage(html);
                bindFavButtons(msgEl);
            } else {
                // Pure conversation — no cards, just the message
                addBotMessage(html);
            }

        } catch (error) {
            console.error('Gemini AI error:', error);
            // Remove last user turn from history since it failed
            state.chatHistory.pop();
            addBotMessage(`⚠️ <strong>Gemini Error:</strong> ${error.message}<br><br><span style="font-size:0.85em;opacity:0.75">Check your API key in ⚙️ Profile settings, or switch to Local Mode by removing the key.</span>`);
        }
    }

    // ---- Core chat processor ----
    function processChatQuery(text, isShowMore = false) {
        const tl = text.toLowerCase().trim();

        // Always use local mode (Gemini API disabled)
        // if (state.profile.apiKey && state.profile.apiKey.trim() !== '') {
        //     processChatQueryWithGemini(text, isShowMore);
        //     return;
        // }

        // "Show more" shortcut
        if (!isShowMore && state.chatContext.hasSearched &&
            state.chatContext.lastType === 'recommendation' &&
            showMoreTriggers.some(p => tl === p || tl.startsWith(p + ' '))) {
            const tip = showTypingIndicator();
            setTimeout(() => { tip.remove(); processChatQuery(state.chatContext.rawQuery, true); }, 700);
            return;
        }

        // Greetings
        if (!isShowMore && greetings.some(g => tl === g || tl.startsWith(g + ' ') || tl.startsWith(g + '!'))) {
            const name = state.profile.loaded ? ` ${state.profile.name}` : '';
            addBotMessage(greetingReplies[Math.floor(Math.random() * greetingReplies.length)].replace('Hey there!', `Hey there${name}!`));
            return;
        }

        // Thank you
        if (!isShowMore && thankYouPhrases.some(p => tl.includes(p))) {
            addBotMessage(thankYouReplies[Math.floor(Math.random() * thankYouReplies.length)]);
            return;
        }

        // Help
        if (!isShowMore && helpPhrases.some(p => tl.includes(p))) {
            addBotMessage(`
                <p>Here's everything I can do! 🤖</p>
                <ul style="margin-top:8px;padding-left:16px;line-height:2.1">
                    <li>🎭 <strong>Mood</strong>: "dark movie", "chill book", "thrilling game"</li>
                    <li>🌐 <strong>Language</strong>: "Hindi movie", "English book", "Kannada film"</li>
                    <li>🏷️ <strong>Genre</strong>: "fantasy book", "sci-fi movie", "RPG game"</li>
                    <li>🎓 <strong>Level</strong>: "beginner fantasy", "advanced sci-fi book"</li>
                    <li>🕹️ <strong>Platform</strong>: "PC game", "mobile game", "console game"</li>
                    <li>🎁 <strong>Bundle</strong>: "give me a bundle", "dark surprise pack"</li>
                    <li>🔍 <strong>Search</strong>: "find Tolkien", "search Harry Potter"</li>
                    <li>🔄 <strong>Show more</strong>: just type <em>"more"</em> after any result!</li>
                    <li>💬 <strong>Ask questions</strong>: "what is fantasy?", "difference between sci-fi and drama"</li>
                </ul>
                <p style="margin-top:10px;font-size:0.85em;opacity:0.75">💡 <em>For full AI conversation like Gemini, add your <strong>Gemini API Key</strong> in ⚙️ Profile settings!</em></p>`);
            return;

        // ── CONVERSATIONAL Q&A (local knowledge base) ──────────────────────
        // Detect question patterns: "what is", "difference between", "explain", etc.
        } else if (!isShowMore && (
            /^(what is|what are|what's|whats)\b/.test(tl) ||
            /\b(difference between|diff between|diff of)\b/.test(tl) ||
            /\b(tell me|explain|describe|define)\b.*\b(diff|difference|meaning|about|what)\b/.test(tl) ||
            /^(explain|tell me about|describe|define)\b/.test(tl) ||
            /^(how do|how does|how can|why is|why are|who is|who are)\b/.test(tl) ||
            /^(is it|are they|can you|could you)\b/.test(tl) ||
            /\bcompare\b/.test(tl) ||
            /\bvs\b/.test(tl)
        )) {
            const qa = getLocalAnswer(tl);
            if (qa) { addBotMessage(qa); return; }
        }

        // 1. Category
        let searchBooks = false, searchMovies = false, searchGames = false;
        if (tl.includes('book') || tl.includes('read') || tl.includes('novel') || tl.includes('literature')) searchBooks = true;
        if (tl.includes('movie') || tl.includes('film') || tl.includes('cinema') || tl.includes('watch') || tl.includes('bollywood') || tl.includes('hollywood')) searchMovies = true;
        if (tl.includes('game') || tl.includes('gaming') || tl.includes('console')) searchGames = true;
        if (!searchBooks && !searchMovies && !searchGames) { searchBooks = true; searchMovies = true; searchGames = true; }

        // 2. Language
        let language = '';
        if      (tl.includes('hindi') || tl.includes('bollywood'))                          language = 'Hindi';
        else if (tl.includes('kannada') || tl.includes('sandalwood') || tl.includes('kollywood')) language = 'Kannada';
        else if (tl.includes('marathi'))                                                     language = 'Marathi';
        else if (tl.includes('gujarati') || tl.includes('gujju'))                           language = 'Gujarati';
        else if (tl.includes('english') || tl.includes('hollywood'))                        language = 'English';

        // 3. Mood
        let mood = '', matchedMoodObj = null;
        for (const m of moodTable) {
            if (tl.includes(m.keyword)) { mood = m.keyword; matchedMoodObj = m; break; }
        }

        // 4. Direct genre
        let directGenre = '';
        for (const gk of genreKeywords) {
            if (tl.includes(gk)) {
                directGenre = gk === 'sci-fi' ? 'Science Fiction' : gk.charAt(0).toUpperCase() + gk.slice(1);
                break;
            }
        }

        // 5. Rating / difficulty
        let rating = '';
        if      (tl.includes('beginner') || tl.includes('easy') || tl.includes('basic') || tl.includes('simple'))         rating = 'Beginner';
        else if (tl.includes('intermediate') || tl.includes('medium') || tl.includes('moderate'))                          rating = 'Intermediate';
        else if (tl.includes('advanced') || tl.includes('expert') || tl.includes('hard') || tl.includes('difficult'))      rating = 'Advanced';

        // 6. Platform (games)
        let platform = '';
        if      (tl.includes('pc') || tl.includes('computer') || tl.includes('windows'))                                   platform = 'PC';
        else if (tl.includes('mobile') || tl.includes('phone') || tl.includes('android') || tl.includes('ios'))            platform = 'Mobile';
        else if (tl.includes('console') || tl.includes('playstation') || tl.includes('xbox') || tl.includes('ps4') || tl.includes('ps5')) platform = 'Console';

        // 7. Title search
        let titleSearch = '';
        const fm = tl.match(/(?:find|search|look for|show me)\s+(.+)/);
        if (fm) titleSearch = fm[1].trim();

        // Reset shown titles on fresh search
        if (!isShowMore) {
            state.chatContext.shownTitles = new Set();
            state.chatContext.rawQuery = text;
        }

        let results = [], reply = '';

        /* Bundle */
        if (tl.includes('bundle') || tl.includes('pack') || tl.includes('surprise')) {
            state.chatContext.lastType = 'bundle';
            const rm = mood || 'chill';
            const bundle = getMoodBundle(rm);
            const emojis = { dark:'🔮', chill:'🌴', adventurous:'🧗', funny:'🎈', romantic:'💖', thrilling:'⚡', 'mind-bending':'🌀', scary:'👻', happy:'😄', sad:'😢', exciting:'🎯', relaxed:'☕' };
            reply = `${emojis[rm] || '🎁'} Here's your <strong>${rm.toUpperCase()}</strong> bundle — Book + Movie + Game, same vibe!`;
            results.push({ item: bundle.book, type: 'book' });
            results.push({ item: bundle.movie, type: 'movie' });
            results.push({ item: bundle.game, type: 'game' });

        /* Title search */
        } else if (titleSearch) {
            state.chatContext.lastType = 'title';
            const all = [
                ...booksData.map(x  => ({ item: x, type: 'book'  })),
                ...moviesData.map(x => ({ item: x, type: 'movie' })),
                ...gamesData.map(x  => ({ item: x, type: 'game'  }))
            ];
            results = all.filter(r =>
                r.item.title.toLowerCase().includes(titleSearch) ||
                (r.item.author_or_director || '').toLowerCase().includes(titleSearch)
            ).slice(0, 5);
            reply = results.length > 0
                ? `🔍 Found <strong>${results.length}</strong> result(s) for "<em>${titleSearch}</em>":`
                : `😕 Nothing found for "${titleSearch}". Try a different keyword!`;

        /* Standard recommendation */
        } else {
            state.chatContext.lastType = 'recommendation';
            state.chatContext.hasSearched = true;

            const tags = [];
            if (language)    tags.push(`🌐 <strong>${language}</strong>`);
            if (mood)        tags.push(`🎭 <strong>${mood}</strong>`);
            if (directGenre) tags.push(`🏷️ <strong>${directGenre}</strong>`);
            if (rating)      tags.push(`🎓 <strong>${rating}</strong>`);
            if (platform)    tags.push(`🕹️ <strong>${platform}</strong>`);

            const variants = [
                `Here are my top picks ${tags.length ? '(' + tags.join(' · ') + ')' : ''}:`,
                `Great taste! Here are your matches ${tags.length ? '— ' + tags.join(' · ') : ''} 🎯`,
                `Based on your vibe ${tags.length ? '(' + tags.join(' · ') + ')' : ''}, check these out ✨:`
            ];
            reply = variants[Math.floor(Math.random() * variants.length)];

            if (searchBooks) {
                const sc = getScoredItems(booksData,  'book',  language, mood, state.profile.favGenre, directGenre, rating, '');
                const fl = sc.filter(i => !state.chatContext.shownTitles.has(i.title));
                results = results.concat(fl.slice(0, 2).map(i => ({ item: i, type: 'book' })));
            }
            if (searchMovies) {
                const sc = getScoredItems(moviesData, 'movie', language, mood, state.profile.favGenre, directGenre, rating, '');
                const fl = sc.filter(i => !state.chatContext.shownTitles.has(i.title));
                results = results.concat(fl.slice(0, 2).map(i => ({ item: i, type: 'movie' })));
            }
            if (searchGames) {
                const sc = getScoredItems(gamesData,  'game',  null,     mood, state.profile.favGenre, directGenre, '',     platform);
                const fl = sc.filter(i => !state.chatContext.shownTitles.has(i.title));
                results = results.concat(fl.slice(0, 1).map(i => ({ item: i, type: 'game' })));
            }
        }

        results = results.slice(0, 5);
        results.forEach(r => state.chatContext.shownTitles.add(r.item.title));

        if (results.length === 0 && !reply.includes('😕')) {
            addBotMessage(`😕 No matches found. Try words like <strong>dark, chill, fantasy, Hindi</strong> or ask for a <em>surprise bundle</em>!`);
            return;
        }

        // Build HTML
        let html = `<p>${reply}</p>`;
        results.forEach(r => { html += buildResultCard(r.item, r.type); });

        if (state.chatContext.lastType === 'recommendation' && results.length > 0) {
            html += `<button class="chat-show-more-btn">🔄 Show more results</button>`;
        }
        if (results.length >= 3 && !isShowMore) {
            html += `<p class="chat-hint">💡 Use <strong>Explore Library</strong> to browse all results with full filters!</p>`;
        }

        const msgEl = addBotMessage(html);
        bindFavButtons(msgEl);

        const showMoreBtn = msgEl.querySelector('.chat-show-more-btn');
        if (showMoreBtn) {
            showMoreBtn.addEventListener('click', () => {
                showMoreBtn.disabled = true;
                showMoreBtn.textContent = '⏳ Loading...';
                const tip = showTypingIndicator();
                setTimeout(() => {
                    tip.remove();
                    showMoreBtn.remove();
                    processChatQuery(state.chatContext.rawQuery, true);
                }, 700);
            });
        }
    }

    /* -----------------------------------------------------------------------
       4b. LOCAL CONVERSATIONAL Q&A KNOWLEDGE BASE
    ----------------------------------------------------------------------- */
    function getLocalAnswer(q) {
        // Comedy vs Sci-Fi
        if (/comedy/.test(q) && /(sci.fi|science fiction)/.test(q) && /(diff|vs|versus|between|compare)/.test(q)) {
            return `<p>😂 vs 🚀 <strong>Comedy vs Sci-Fi:</strong></p>
<ul style="padding-left:16px;line-height:2.1">
  <li>😂 <strong>Comedy</strong> — Humor & fun! Makes you laugh. Any setting, real or fictional. <em>3 Idiots, Hera Pheri</em></li>
  <li>🚀 <strong>Sci-Fi</strong> — Futuristic science, space, AI, technology. Thought-provoking. <em>Interstellar, Dune, The Matrix</em></li>
</ul>
<p>💡 Want one? Try: <strong>"funny comedy movie"</strong> or <strong>"mind-bending sci-fi movie"</strong>!</p>`;
        }
        // Fantasy vs Comedy difference
        if (/fantasy/.test(q) && /comedy/.test(q) && /(diff|vs|versus|between|compare)/.test(q)) {
            return `<p>Great question! 🎭</p>
<ul style="padding-left:16px;line-height:2.1">
  <li>🧙 <strong>Fantasy</strong> — Imaginary worlds with magic, dragons & epic quests. <em>Think: Harry Potter, LOTR.</em> Goal: wonder & adventure.</li>
  <li>😂 <strong>Comedy</strong> — Humor-driven stories designed to make you laugh. Can be any setting. Goal: fun & entertainment.</li>
</ul>
<p>💡 They can overlap — like a <em>funny fantasy</em>! Want one? Try: <strong>"funny fantasy book"</strong></p>`;
        }
        // Sci-Fi vs Fantasy
        if (/(diff|vs|versus|between|compare)/.test(q) && /(sci.fi|science fiction)/.test(q) && /fantasy/.test(q)) {
            return `<p>🚀 vs 🧙 <strong>Sci-Fi vs Fantasy:</strong></p>
<ul style="padding-left:16px;line-height:2.1">
  <li><strong>Sci-Fi</strong> — Future tech, space, science. "What <em>could</em> be possible?" → <em>Interstellar, Dune, The Matrix</em></li>
  <li><strong>Fantasy</strong> — Magic, myth, imagined worlds. "What if magic was real?" → <em>LOTR, Harry Potter, Narnia</em></li>
</ul>`;
        }
        // What is Fantasy
        if (/(what is|what's|define|explain|describe) fantasy/.test(q)) {
            return `<p>🧙 <strong>Fantasy</strong> is a genre set in imaginary worlds with magic, mythical creatures, and epic adventures!</p><p>Famous examples: <em>Harry Potter, Lord of the Rings, Game of Thrones.</em></p><p>Try: <strong>"dark fantasy book"</strong> or <strong>"fantasy RPG game"</strong>!</p>`;
        }
        // What is Sci-Fi
        if (/(what is|what's|define|explain) (sci.fi|science fiction)/.test(q)) {
            return `<p>🚀 <strong>Science Fiction</strong> is about futuristic science — space travel, AI, robots, time machines, alien worlds.</p><p>Famous: <em>Interstellar, Dune, The Matrix, Arrival.</em></p><p>Try: <strong>"mind-bending sci-fi movie"</strong>!</p>`;
        }
        // What is Drama
        if (/(what is|what's|define|explain) (drama|dramatic)/.test(q)) {
            return `<p>🎭 <strong>Drama</strong> focuses on realistic, emotional storytelling — relationships, conflict, real human struggles.</p><p>Examples: <em>3 Idiots, Shawshank Redemption, Taare Zameen Par.</em></p><p>Try: <strong>"romantic drama movie"</strong>!</p>`;
        }
        // What is Comedy
        if (/(what is|what's|define|explain) comedy/.test(q)) {
            return `<p>😂 <strong>Comedy</strong> is designed to entertain through humor, funny situations, and lighthearted moments.</p><p>Examples: <em>3 Idiots, The Hangover, Hera Pheri.</em></p><p>Try: <strong>"funny Hindi movie"</strong>!</p>`;
        }
        // What is Action
        if (/(what is|what's|define|explain) action/.test(q)) {
            return `<p>⚡ <strong>Action</strong> genre = fast-paced excitement, fights, chases, explosions!</p><p>Examples: <em>Avengers, Baahubali, Mission Impossible.</em></p><p>Try: <strong>"thrilling action movie"</strong>!</p>`;
        }
        // What is RPG
        if (/(what is|what's|define|explain) rpg/.test(q)) {
            return `<p>🎮 <strong>RPG (Role-Playing Game)</strong> — you control a character and shape the story through choices. Deep lore, leveling up, quests!</p><p>Examples: <em>Skyrim, The Witcher 3, Final Fantasy.</em></p><p>Try: <strong>"adventurous RPG game"</strong>!</p>`;
        }
        // What is FPS
        if (/(what is|what's|define|explain) fps/.test(q)) {
            return `<p>🔫 <strong>FPS (First-Person Shooter)</strong> — you see through the character's eyes and shoot enemies. Fast, intense, competitive!</p><p>Examples: <em>Call of Duty, CS:GO, Valorant.</em></p><p>Try: <strong>"thrilling FPS game"</strong>!</p>`;
        }
        // Bored / surprise me
        if (/(bored|don.t know|nothing to|what should i|what to watch|what to read|what to play|suggest something|surprise me)/.test(q)) {
            const moods = ['dark','chill','adventurous','funny','thrilling'];
            const rm = moods[Math.floor(Math.random() * moods.length)];
            const bundle = getMoodBundle(rm);
            return `<p>😄 No worries! Here's a random <strong>${rm.toUpperCase()}</strong> pick for you:</p>
<p>📚 <strong>Book:</strong> ${bundle.book?.title || 'N/A'}<br>
🎬 <strong>Movie:</strong> ${bundle.movie?.title || 'N/A'}<br>
🎮 <strong>Game:</strong> ${bundle.game?.title || 'N/A'}</p>
<p>Or type a mood like <strong>"chill movie"</strong> for more! 🎯</p>`;
        }
        // How to use
        if (/(how do i use|how does this work|how to use|how to get recommendations)/.test(q)) {
            return `<p>🤖 Here's how to use me:</p>
<ul style="padding-left:16px;line-height:2.1">
  <li>🎭 Say a <strong>mood</strong>: "dark", "chill", "thrilling", "romantic"</li>
  <li>🌐 Say a <strong>language</strong>: "Hindi", "English", "Kannada"</li>
  <li>🏷️ Say a <strong>genre</strong>: "fantasy", "drama", "sci-fi", "RPG"</li>
  <li>🎁 Ask for a <strong>bundle</strong>: "surprise bundle"</li>
</ul>
<p>💡 Add your <strong>Gemini API Key</strong> in ⚙️ Profile for full AI chat!</p>`;
        }
        // What is SmartMatch
        if (/(what is|what's|about|tell me about) (aura|aurasuggest|smartmatch|this app|this bot)/.test(q)) {
            return `<p>🌟 <strong>SmartMatch</strong> is your AI-powered recommendation assistant for <strong>Books, Movies & Games!</strong></p>
<p>📚 ${booksData.length}+ Books &nbsp;|&nbsp; 🎬 ${moviesData.length}+ Movies &nbsp;|&nbsp; 🎮 ${gamesData.length}+ Games</p>
<p>Describe your mood and I'll find the perfect match! Add a <strong>Gemini API key</strong> for full AI chat 🚀</p>`;
        }
        return null;  // Fall through to recommendation engine
    }

    /* -----------------------------------------------------------------------
       5. RECOMMENDATION ENGINE
    ----------------------------------------------------------------------- */
    function getScoredItems(dataset, type, language, mood, favGenre, directGenre = '', rating = '', platform = '') {
        const moodObj = moodTable.find(m => m.keyword === mood);

        const scored = dataset.map(item => {
            let score = 0.0;
            const itemMood  = (item.mood || item.mood_tags || '').toLowerCase();
            const itemGenre = (item.genre || '').toLowerCase();

            // Language
            if (language && item.language) {
                if (item.language.toLowerCase() === language.toLowerCase()) score += 6.0;
                else score -= 2.0;
            }
            // Mood
            if (moodObj) {
                const g1 = moodObj.genre1.toLowerCase(), g2 = moodObj.genre2.toLowerCase();
                if (itemGenre.includes(g1)) score += 4.0;
                if (itemGenre.includes(g2)) score += 3.0;
                if (itemMood.includes(moodObj.keyword)) score += 3.0;
                if (type === 'game' && (itemMood.includes(moodObj.gameGenre.toLowerCase()) || itemGenre.includes(moodObj.gameGenre.toLowerCase()))) score += 3.0;
            }
            // Direct genre
            if (directGenre && itemGenre.includes(directGenre.toLowerCase())) score += 5.0;
            // Rating/difficulty
            if (rating && item.rating && item.rating.toLowerCase() === rating.toLowerCase()) score += 4.0;
            // Platform
            if (type === 'game' && platform && item.platform) {
                if (item.platform.toLowerCase().includes(platform.toLowerCase())) score += 5.0;
                else score -= 1.0;
            }
            // Profile genre
            if (favGenre && itemGenre.includes(favGenre.toLowerCase())) score += 2.0;
            // Small random for variety
            score += Math.random() * 0.5;

            return { item, score };
        });

        scored.sort((a, b) => b.score - a.score);
        return scored.map(x => x.item);
    }

    /* -----------------------------------------------------------------------
       6. SURPRISE BUNDLE ROLLER
    ----------------------------------------------------------------------- */
    function setupBundleRoller() {
        elements.moodCards.forEach(card => {
            card.addEventListener('click', () => {
                elements.moodCards.forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                state.selectedRollMood = card.getAttribute('data-mood');
                elements.rollBundleBtn.disabled = false;
                elements.rollBundleBtn.textContent = `Roll ${state.selectedRollMood.toUpperCase()} Bundle 🎲`;
            });
        });
        elements.rollBundleBtn.addEventListener('click', rollSurpriseBundle);
    }

    function rollSurpriseBundle() {
        if (state.isRolling || !state.selectedRollMood) return;
        state.isRolling = true;
        elements.rollBundleBtn.disabled = true;
        elements.bundleResultsContainer.style.display = 'none';
        elements.bundleRollerBox.style.display = 'flex';
        elements.reelBook.querySelector('.reel-content').classList.add('reel-spinning');
        elements.reelMovie.querySelector('.reel-content').classList.add('reel-spinning');
        elements.reelGame.querySelector('.reel-content').classList.add('reel-spinning');

        let t = 0;
        const iv = setInterval(() => {
            elements.reelBook.querySelector('.reel-content').textContent  = booksData[Math.floor(Math.random() * booksData.length)].title;
            elements.reelMovie.querySelector('.reel-content').textContent = moviesData[Math.floor(Math.random() * moviesData.length)].title;
            elements.reelGame.querySelector('.reel-content').textContent  = gamesData[Math.floor(Math.random() * gamesData.length)].title;
            t += 100;
            if (t >= 1500) { clearInterval(iv); stopSpinningAndShowResults(); }
        }, 100);
    }

    function stopSpinningAndShowResults() {
        ['reel-content'].forEach(() => {});
        elements.reelBook.querySelector('.reel-content').classList.remove('reel-spinning');
        elements.reelMovie.querySelector('.reel-content').classList.remove('reel-spinning');
        elements.reelGame.querySelector('.reel-content').classList.remove('reel-spinning');

        const bundle = getMoodBundle(state.selectedRollMood);
        elements.reelBook.querySelector('.reel-content').innerHTML  = `📖 <strong>${bundle.book.title}</strong>`;
        elements.reelMovie.querySelector('.reel-content').innerHTML = `🎬 <strong>${bundle.movie.title}</strong>`;
        elements.reelGame.querySelector('.reel-content').innerHTML  = `🎮 <strong>${bundle.game.title}</strong>`;

        elements.bundleResultsContainer.innerHTML = '';
        const cats = [
            { item: bundle.book,  type: 'book',  label: '📖 Book',  badgeClass: 'badge-book'  },
            { item: bundle.movie, type: 'movie', label: '🎬 Movie', badgeClass: 'badge-movie' },
            { item: bundle.game,  type: 'game',  label: '🎮 Game',  badgeClass: 'badge-game'  }
        ];
        cats.forEach(cat => {
            const card = document.createElement('div');
            card.classList.add('item-card');
            const isFav    = isFavorited(cat.item.title, cat.type);
            const creator  = getCreator(cat.item, cat.type);
            let subtitle   = creator || 'N/A';
            let metaHtml   = '';
            let summary    = '';

            if (cat.type === 'book') {
                metaHtml = `
                    <div class="item-meta-item">✍️ <span>${creator || 'N/A'}</span></div>
                    <div class="item-meta-item">🌐 <span>${cat.item.language || 'N/A'}</span></div>
                    <div class="item-meta-item">🏷️ <span>${cat.item.genre} (${cat.item.rating})</span></div>`;
            } else if (cat.type === 'movie') {
                metaHtml = `
                    <div class="item-meta-item">🎥 <span>${creator || 'N/A'}</span></div>
                    <div class="item-meta-item">🌐 <span>${cat.item.language || 'N/A'}</span></div>
                    <div class="item-meta-item">🏷️ <span>${cat.item.genre} (${cat.item.rating})</span></div>`;
            } else {
                subtitle = cat.item.platform || 'N/A';
                summary  = cat.item.summary || 'No summary available.';
                metaHtml = `
                    <div class="item-meta-item">🕹️ <span>${cat.item.platform || 'N/A'}</span></div>
                    <div class="item-meta-item">🏷️ <span>${cat.item.genre}</span></div>`;
            }

            card.innerHTML = `
                <div class="item-card-main">
                    <span class="item-type-badge ${cat.badgeClass}">${cat.type}</span>
                    <h3>${cat.item.title}</h3>
                    <p style="font-size:.8rem;font-style:italic;margin-bottom:12px;color:var(--secondary)">${subtitle}</p>
                    ${metaHtml}
                    ${summary ? `<p class="item-summary">${summary}</p>` : ''}
                </div>
                <div class="item-card-footer">
                    <button class="btn btn-secondary btn-sm btn-favorite-toggle" data-title="${cat.item.title}" data-type="${cat.type}">
                        ${isFav ? '❤️ Added' : '🤍 Favorite'}
                    </button>
                </div>`;

            card.querySelector('.btn-favorite-toggle').addEventListener('click', e => {
                toggleFavorite(cat.item, cat.type);
                const btn = e.currentTarget;
                btn.innerHTML = isFavorited(cat.item.title, cat.type) ? '❤️ Added' : '🤍 Favorite';
            });
            elements.bundleResultsContainer.appendChild(card);
        });

        setTimeout(() => {
            elements.bundleRollerBox.style.display = 'none';
            elements.bundleResultsContainer.style.display = 'grid';
            state.isRolling = false;
            elements.rollBundleBtn.disabled = false;
        }, 800);
    }

    function getMoodBundle(moodName) {
        const moodObj = moodTable.find(m => m.keyword === moodName) || moodTable[1];
        const bookMatches = booksData.filter(b => b.genre.includes(moodObj.genre1) || b.genre.includes(moodObj.genre2));
        const selectedBook = bookMatches.length > 0 ? bookMatches[Math.floor(Math.random() * bookMatches.length)] : booksData[Math.floor(Math.random() * booksData.length)];
        const movieMatches = moviesData.filter(m => (m.genre.includes(moodObj.genre1) || m.genre.includes(moodObj.genre2)) && m.language === selectedBook.language);
        const selectedMovie = movieMatches.length > 0 ? movieMatches[Math.floor(Math.random() * movieMatches.length)] : moviesData[Math.floor(Math.random() * moviesData.length)];
        const gameMatches = gamesData.filter(g => g.genre.includes(moodObj.genre2) || g.genre.includes(moodObj.gameGenre));
        const selectedGame = gameMatches.length > 0 ? gameMatches[Math.floor(Math.random() * gameMatches.length)] : gamesData[Math.floor(Math.random() * gamesData.length)];
        return { book: selectedBook, movie: selectedMovie, game: selectedGame };
    }

    /* -----------------------------------------------------------------------
       7. EXPLORE LIBRARY
    ----------------------------------------------------------------------- */
    function setupExploreLibrary() {
        populateGenreDropdown();

        elements.librarySearchInput.addEventListener('input', () => {
            state.searchQuery = elements.librarySearchInput.value.trim();
            state.currentPage = 1;
            renderLibraryItems();
        });

        elements.exploreCategoryTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                elements.exploreCategoryTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                state.exploreCategory = tab.getAttribute('data-category');
                state.currentPage = 1;
                const isGames = state.exploreCategory === 'games';
                elements.filterLangGroup.style.display = isGames ? 'none' : 'flex';
                elements.filterMoodGroup.style.display = isGames ? 'none' : 'flex';
                populateGenreDropdown();
                renderLibraryItems();
            });
        });

        elements.filterGenre.addEventListener('change', () => { state.filterGenre = elements.filterGenre.value; state.currentPage = 1; renderLibraryItems(); });
        elements.filterLanguage.addEventListener('change', () => { state.filterLanguage = elements.filterLanguage.value; state.currentPage = 1; renderLibraryItems(); });
        elements.filterMood.addEventListener('change', () => { state.filterMood = elements.filterMood.value; state.currentPage = 1; renderLibraryItems(); });
        elements.sortBy.addEventListener('change', () => { state.sortBy = elements.sortBy.value; renderLibraryItems(); });

        elements.prevPageBtn.addEventListener('click', () => {
            if (state.currentPage > 1) { state.currentPage--; renderLibraryItems(); elements.librarySearchInput.scrollIntoView({ behavior: 'smooth' }); }
        });
        elements.nextPageBtn.addEventListener('click', () => {
            const maxPages = Math.ceil(getFilteredData().length / state.itemsPerPage);
            if (state.currentPage < maxPages) { state.currentPage++; renderLibraryItems(); elements.librarySearchInput.scrollIntoView({ behavior: 'smooth' }); }
        });

        renderLibraryItems();
    }

    function populateGenreDropdown() {
        let dataset = [];
        if (state.exploreCategory === 'all' || state.exploreCategory === 'books')  dataset = dataset.concat(booksData);
        if (state.exploreCategory === 'all' || state.exploreCategory === 'movies') dataset = dataset.concat(moviesData);
        if (state.exploreCategory === 'all' || state.exploreCategory === 'games')  dataset = dataset.concat(gamesData);

        const genres = [...new Set(dataset.map(i => i.genre).filter(Boolean))].sort();
        elements.filterGenre.innerHTML = '<option value="all">All Genres</option>' +
            genres.map(g => `<option value="${g}">${g}</option>`).join('');
        elements.filterGenre.value = state.filterGenre;
    }

    function getFilteredData() {
        let data = [];
        if (state.exploreCategory === 'all' || state.exploreCategory === 'books')  data = data.concat(booksData.map(i => ({ ...i, _type: 'book' })));
        if (state.exploreCategory === 'all' || state.exploreCategory === 'movies') data = data.concat(moviesData.map(i => ({ ...i, _type: 'movie' })));
        if (state.exploreCategory === 'all' || state.exploreCategory === 'games')  data = data.concat(gamesData.map(i => ({ ...i, _type: 'game' })));

        const q = state.searchQuery.toLowerCase();
        if (q) {
            data = data.filter(i =>
                i.title.toLowerCase().includes(q) ||
                (i.author_or_director || '').toLowerCase().includes(q) ||
                (i.genre || '').toLowerCase().includes(q) ||
                (i.summary || '').toLowerCase().includes(q)
            );
        }
        if (state.filterGenre !== 'all') data = data.filter(i => i.genre === state.filterGenre);
        if (state.filterLanguage !== 'all') data = data.filter(i => i.language === state.filterLanguage);
        if (state.filterMood !== 'all') {
            const mf = state.filterMood.toLowerCase();
            data = data.filter(i => (i.mood || i.mood_tags || '').toLowerCase().includes(mf));
        }

        // Sort
        if (state.sortBy === 'title-asc')  data.sort((a, b) => a.title.localeCompare(b.title));
        if (state.sortBy === 'title-desc') data.sort((a, b) => b.title.localeCompare(a.title));
        if (state.sortBy === 'rating') {
            const rOrder = { 'Advanced': 3, 'Intermediate': 2, 'Beginner': 1 };
            data.sort((a, b) => (rOrder[b.rating] || 0) - (rOrder[a.rating] || 0));
        }
        return data;
    }

    function renderLibraryItems() {
        const filtered = getFilteredData();
        const total    = filtered.length;
        const maxPages = Math.max(1, Math.ceil(total / state.itemsPerPage));
        if (state.currentPage > maxPages) state.currentPage = maxPages;

        const start = (state.currentPage - 1) * state.itemsPerPage;
        const pageItems = filtered.slice(start, start + state.itemsPerPage);

        elements.resultsCountText.textContent = `Showing ${total} item${total !== 1 ? 's' : ''}`;
        elements.paginationInfo.textContent = `Page ${state.currentPage} of ${maxPages}`;
        elements.prevPageBtn.disabled = state.currentPage <= 1;
        elements.nextPageBtn.disabled = state.currentPage >= maxPages;

        elements.libraryResultsGrid.innerHTML = '';
        if (pageItems.length === 0) {
            elements.libraryResultsGrid.innerHTML = '<div class="empty-state">No items found matching your filters.</div>';
            return;
        }

        pageItems.forEach(item => {
            const type = item._type;
            const card = document.createElement('div');
            card.classList.add('item-card');
            const isFav   = isFavorited(item.title, type);
            const creator = getCreator(item, type);
            const icon    = type === 'book' ? '📖' : (type === 'movie' ? '🎬' : '🎮');
            const badge   = `badge-${type}`;

            card.innerHTML = `
                <div class="item-card-main">
                    <span class="item-type-badge ${badge}">${type}</span>
                    <h3>${icon} ${item.title}</h3>
                    <p class="item-creator">${creator || 'N/A'}</p>
                    <div class="item-meta">
                        ${item.genre ? `<span class="item-tag">${item.genre}</span>` : ''}
                        ${item.language ? `<span class="item-tag">${item.language}</span>` : ''}
                        ${item.rating ? `<span class="item-tag">${item.rating}</span>` : ''}
                        ${item.platform ? `<span class="item-tag">${item.platform}</span>` : ''}
                    </div>
                    ${item.summary ? `<p class="item-summary">${item.summary.slice(0, 120)}...</p>` : ''}
                </div>
                <div class="item-card-footer">
                    <button class="btn btn-secondary btn-sm btn-favorite-toggle" data-title="${item.title}" data-type="${type}">
                        ${isFav ? '❤️ Added' : '🤍 Favorite'}
                    </button>
                </div>`;

            card.querySelector('.btn-favorite-toggle').addEventListener('click', e => {
                toggleFavorite(item, type);
                const btn = e.currentTarget;
                btn.innerHTML = isFavorited(item.title, type) ? '❤️ Added' : '🤍 Favorite';
            });
            elements.libraryResultsGrid.appendChild(card);
        });
    }

    /* -----------------------------------------------------------------------
       8. STATS DASHBOARD
    ----------------------------------------------------------------------- */
    function setupStatsDashboard() {
        elements.statBooks.textContent  = booksData.length.toLocaleString();
        elements.statMovies.textContent = moviesData.length.toLocaleString();
        elements.statGames.textContent  = gamesData.length.toLocaleString();
    }

    function animateDashboardProgressBars() {
        // Genre chart (books + movies)
        const allBM = [...booksData, ...moviesData];
        const genreCounts = {};
        allBM.forEach(i => { if (i.genre) genreCounts[i.genre] = (genreCounts[i.genre] || 0) + 1; });
        renderBarChart(elements.genreBarsContainer, genreCounts, 8);

        // Language chart
        const langCounts = {};
        [...booksData, ...moviesData].forEach(i => { if (i.language) langCounts[i.language] = (langCounts[i.language] || 0) + 1; });
        renderBarChart(elements.langBarsContainer, langCounts, 6);
    }

    function renderBarChart(container, countObj, topN = 8) {
        const sorted = Object.entries(countObj).sort((a, b) => b[1] - a[1]).slice(0, topN);
        const maxVal = sorted[0]?.[1] || 1;
        container.innerHTML = '';
        sorted.forEach(([label, count]) => {
            const pct = Math.round((count / maxVal) * 100);
            const row = document.createElement('div');
            row.classList.add('bar-row');
            row.innerHTML = `
                <span class="bar-label">${label}</span>
                <div class="bar-track">
                    <div class="bar-fill" style="width:0%" data-target="${pct}%"></div>
                </div>
                <span class="bar-value">${count}</span>`;
            container.appendChild(row);
            setTimeout(() => { row.querySelector('.bar-fill').style.width = `${pct}%`; }, 50);
        });
    }

    /* -----------------------------------------------------------------------
       9. AI DETAILED INSIGHTS MODAL
       ----------------------------------------------------------------------- */
    function setupDetailedInsights() {
        const insightsModal = document.getElementById('insights-modal');
        const closeInsightsBtn = document.getElementById('close-insights-modal-btn');
        
        console.log("setupDetailedInsights initialized. Modal overlay found:", !!insightsModal);
        
        if (closeInsightsBtn && insightsModal) {
            closeInsightsBtn.addEventListener('click', () => {
                insightsModal.style.display = 'none';
            });
            
            insightsModal.addEventListener('click', e => {
                if (e.target === insightsModal) {
                    insightsModal.style.display = 'none';
                }
            });
        }
        
        // Delegated click listener to handle clicks on item cards / favorites
        document.addEventListener('click', e => {
            // Find if click is on/within a clickable card or favorite item
            const card = e.target.closest('.chat-result-card, .item-card, .fav-info');
            if (!card) return;
            
            // Ignore clicks on buttons/actions
            if (e.target.closest('.btn-card-fav, .btn-favorite-toggle, .remove-fav-btn, .btn-ai-summary')) {
                console.log("Click ignored - hit favorite/action button inside card");
                return;
            }
            
            let title = '';
            let type = '';
            
            if (card.classList.contains('chat-result-card')) {
                const favBtn = card.querySelector('.btn-card-fav');
                if (favBtn) {
                    title = favBtn.getAttribute('data-title');
                    type = favBtn.getAttribute('data-type');
                }
            } else if (card.classList.contains('item-card')) {
                const favBtn = card.querySelector('.btn-favorite-toggle');
                if (favBtn) {
                    title = favBtn.getAttribute('data-title');
                    type = favBtn.getAttribute('data-type');
                }
            } else if (card.classList.contains('fav-info')) {
                const removeBtn = card.nextElementSibling;
                if (removeBtn) {
                    const key = removeBtn.getAttribute('data-key'); // type-title
                    const dashIdx = key.indexOf('-');
                    if (dashIdx > -1) {
                        type = key.substring(0, dashIdx);
                        title = key.substring(dashIdx + 1);
                    }
                }
            }
            
            if (title && type) {
                showInsightsModal(title, type);
            }
        });
        
        // Handle setup API button click inside the modal
        document.addEventListener('click', e => {
            if (e.target && e.target.id === 'insights-setup-api-btn') {
                if (insightsModal) insightsModal.style.display = 'none';
                openProfileModal();
            }
        });
    }

    async function showInsightsModal(title, type) {
        console.log("showInsightsModal running for title:", title, "type:", type);
        let item = null;
        
        const cleanTitle = (title || '').toLowerCase().trim();
        const htmlDecode = str => {
            const temp = document.createElement('div');
            temp.innerHTML = str;
            return temp.textContent;
        };
        const decodedTitle = htmlDecode(cleanTitle).toLowerCase().trim();
        
        const finder = x => {
            const xTitle = (x.title || '').toLowerCase().trim();
            const decodedX = htmlDecode(xTitle).toLowerCase().trim();
            return xTitle === cleanTitle || decodedX === decodedTitle || decodedX === cleanTitle || xTitle === decodedTitle;
        };
        
        if (type === 'book')  item = booksData.find(finder);
        if (type === 'movie') item = moviesData.find(finder);
        if (type === 'game')  item = gamesData.find(finder);
        
        const displayTitle = item ? item.title : title;
        const creator = item ? getCreator(item, type) : '';
        const creLabel = type === 'book' ? 'By' : (type === 'movie' ? 'Dir.' : 'Platform');
        const icon = type === 'book' ? '📖' : (type === 'movie' ? '🎬' : '🎮');
        
        document.getElementById('insights-title').textContent = displayTitle;
        document.getElementById('insights-icon').textContent = icon;
        
        const typeBadge = document.getElementById('insights-type-badge');
        typeBadge.textContent = type;
        typeBadge.className = `item-type-badge badge-${type}`;
        
        document.getElementById('insights-creator').innerHTML = `${creLabel}: <strong>${creator || 'N/A'}</strong>`;
        
        const langLabel = document.getElementById('insights-lang-label');
        const langEl = document.getElementById('insights-lang');
        const genreEl = document.getElementById('insights-genre');
        const ratingLabel = document.getElementById('insights-rating-label');
        const ratingEl = document.getElementById('insights-rating');
        
        const genreVal = item ? item.genre : 'N/A';
        genreEl.textContent = genreVal || 'N/A';
        
        if (type === 'game') {
            langLabel.innerHTML = '🕹️ Platform:';
            langEl.textContent = (item ? item.platform : 'N/A') || 'N/A';
            ratingLabel.innerHTML = '🎭 Mood:';
            ratingEl.textContent = (item ? (item.mood || item.mood_tags) : 'N/A') || 'N/A';
        } else {
            langLabel.innerHTML = '🌐 Language:';
            langEl.textContent = (item ? item.language : 'N/A') || 'N/A';
            ratingLabel.innerHTML = '⭐ Rating:';
            ratingEl.textContent = (item ? item.rating : 'N/A') || 'N/A';
        }
        
        const summaryContent = document.getElementById('insights-summary-content');
        
        // Check cache first
        if (state.summaryCache[displayTitle]) {
            console.log("Loading summary from memory cache.");
            summaryContent.innerHTML = `<p class="insights-summary-text">${state.summaryCache[displayTitle]}</p>`;
        } else if (type === 'game' && item && item.summary) {
            console.log("Loading static summary from games database.");
            summaryContent.innerHTML = `<p class="insights-summary-text">${item.summary}</p>`;
        } else {
            // Show shimmer briefly
            summaryContent.innerHTML = `
                <div class="ai-summary-loading">
                    <div class="summary-shimmer"></div>
                    <div class="summary-shimmer"></div>
                    <div class="summary-shimmer short"></div>
                </div>
            `;
            
            // Generate locally — no API needed
            await new Promise(r => setTimeout(r, 700));
            const summaryText = generateLocalSummary(displayTitle, type, creator, genreVal, item && item.language);
            state.summaryCache[displayTitle] = summaryText;
            summaryContent.innerHTML = `<p class="insights-summary-text">${summaryText}</p>`;
        }
        
        document.getElementById('insights-modal').style.display = 'flex';
    }

    // Start everything
    init();

    /* ===================================================================
       ADMIN PANEL LOGIC (appended outside of init to keep it modular)
       =================================================================== */
    (function setupAdminPanel() {
        const ADMIN_PASSWORD = 'admin123';
        let loginAttempts = 0;
        const MAX_ATTEMPTS = 3;
        
        // Wipe old plain-text logs and start fresh with structured logs
        let adminLogEntries = [];
        try {
            const stored = JSON.parse(localStorage.getItem('smartmatch_admin_log') || '[]');
            // Only keep if it's the new object format
            if (stored.length > 0 && typeof stored[0] === 'object' && stored[0].action) {
                adminLogEntries = stored;
            }
        } catch(e) {}

        let adminUpdateTarget = null; // { category, index }
        let adminDeleteTarget = null; // { category, index }

        // --- Helper: Clock ---
        function updateClock() {
            const timeEl = document.getElementById('admin-clock-time');
            const dateEl = document.getElementById('admin-clock-date');
            if(!timeEl || !dateEl) return;
            const now = new Date();
            timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            dateEl.textContent = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
        }
        setInterval(updateClock, 1000);
        updateClock();

        // --- Helper: timestamp ---
        function timestamp() {
            const d = new Date();
            return d.toLocaleString('en-IN', { hour12: false });
        }

        // --- Helper: showToast ---
        function showToast(msg, type = 'info') {
            const container = document.getElementById('toast-container');
            if(!container) return;
            const toast = document.createElement('div');
            toast.className = `toast toast-${type}`;
            
            let icon = 'ℹ️';
            if(type === 'success') icon = '✅';
            if(type === 'error') icon = '❌';
            if(type === 'warning') icon = '⚠️';
            
            toast.innerHTML = `<span>${icon}</span> <span>${msg}</span>`;
            container.appendChild(toast);
            
            setTimeout(() => {
                toast.classList.add('hiding');
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        }

        // --- Helper: log an action ---
        function logAction(type, category, title, status) {
            const entry = { time: timestamp(), type, category, title, status };
            adminLogEntries.unshift(entry);
            if (adminLogEntries.length > 200) adminLogEntries.length = 200;
            localStorage.setItem('smartmatch_admin_log', JSON.stringify(adminLogEntries));
            renderLog();
        }

        // --- Helper: get data array by category ---
        function getDataArray(cat) {
            if (cat === 'book') return booksData;
            if (cat === 'movie') return moviesData;
            if (cat === 'game') return gamesData;
            return [];
        }

        // --- Helper: get field definitions by category ---
        function getFields(cat) {
            if (cat === 'book') return [
                { key: 'title', label: 'Title', required: true },
                { key: 'author_or_director', label: 'Author', required: true },
                { key: 'genre', label: 'Genre', required: true },
                { key: 'mood_tags', label: 'Mood', required: false },
                { key: 'rating', label: 'Rating / Level', required: false },
                { key: 'language', label: 'Language', required: false }
            ];
            if (cat === 'movie') return [
                { key: 'title', label: 'Title', required: true },
                { key: 'author_or_director', label: 'Director', required: true },
                { key: 'genre', label: 'Genre', required: true },
                { key: 'mood_tags', label: 'Mood', required: false },
                { key: 'rating', label: 'Rating', required: false },
                { key: 'language', label: 'Language', required: false }
            ];
            if (cat === 'game') return [
                { key: 'title', label: 'Title', required: true },
                { key: 'summary', label: 'Summary', required: false, textarea: true },
                { key: 'genre', label: 'Genre', required: true },
                { key: 'platform', label: 'Platform', required: false },
                { key: 'mood_tags', label: 'Mood', required: false }
            ];
            return [];
        }

        // --- Helper: render form fields into a container ---
        function renderFormFields(containerId, fields, values) {
            const container = document.getElementById(containerId);
            if (!container) return;
            container.innerHTML = '';
            fields.forEach(f => {
                const div = document.createElement('div');
                div.className = 'admin-input-group' + (f.textarea ? ' full-width' : '');
                
                const lbl = document.createElement('label');
                lbl.textContent = f.label + (f.required ? ' *' : '');
                div.appendChild(lbl);
                
                if (f.textarea) {
                    const ta = document.createElement('textarea');
                    ta.id = containerId + '-' + f.key;
                    ta.placeholder = 'Enter ' + f.label.toLowerCase();
                    ta.value = values ? (values[f.key] || '') : '';
                    div.appendChild(ta);
                } else {
                    const inp = document.createElement('input');
                    inp.type = 'text';
                    inp.id = containerId + '-' + f.key;
                    inp.placeholder = 'Enter ' + f.label.toLowerCase();
                    inp.value = values ? (values[f.key] || '') : '';
                    div.appendChild(inp);
                }
                container.appendChild(div);
            });
            container.style.display = '';
        }

        function readFormValues(containerId, fields) {
            const obj = {};
            fields.forEach(f => {
                const el = document.getElementById(containerId + '-' + f.key);
                obj[f.key] = el ? el.value.trim() : '';
            });
            return obj;
        }

        // --- LOGOUT ---
        const logoutBtn = document.getElementById('admin-logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                const dashSection = document.getElementById('admin-dashboard-section');
                const gate = document.getElementById('auth-gate');
                dashSection.style.display = 'none';
                gate.style.display = 'flex';
                
                // Clear password input in auth gate
                const adminInput = document.getElementById('admin-gate-password');
                if (adminInput) adminInput.value = '';
                
                logAction('logout', 'System', 'Admin Logged Out', 'info');
                showToast('Logged out successfully', 'info');
            });
        }

        // --- ADMIN SUB-TABS ---
        const adminTabs = document.querySelectorAll('.admin-tab');
        const adminPanels = document.querySelectorAll('.admin-panel');
        adminTabs.forEach(btn => {
            if (btn.id === 'admin-logout-btn') return;
            btn.addEventListener('click', () => {
                adminTabs.forEach(t => t.classList.remove('active'));
                btn.classList.add('active');
                const action = btn.getAttribute('data-action');
                adminPanels.forEach(p => {
                    p.classList.remove('active');
                    if (p.id === 'admin-panel-' + action) p.classList.add('active');
                });
                if (action === 'stats') renderStats();
                if (action === 'log') renderLog();
                if (action === 'add') renderAddFields();
            });
        });

        // --- ADD RECORD ---
        const addCatSelect = document.getElementById('admin-add-category');
        function renderAddFields() {
            const cat = addCatSelect ? addCatSelect.value : 'book';
            renderFormFields('admin-add-fields', getFields(cat), null);
        }
        if (addCatSelect) addCatSelect.addEventListener('change', renderAddFields);
        renderAddFields();

        const addSubmitBtn = document.getElementById('admin-add-submit-btn');
        if (addSubmitBtn) addSubmitBtn.addEventListener('click', () => {
            const cat = addCatSelect.value;
            const fields = getFields(cat);
            const vals = readFormValues('admin-add-fields', fields);

            for (const f of fields) {
                if (f.required && !vals[f.key]) {
                    showToast(`"${f.label}" is required.`, 'error');
                    return;
                }
            }

            const arr = getDataArray(cat);
            const titleLower = vals.title.toLowerCase();
            if (arr.some(item => item.title.toLowerCase() === titleLower)) {
                showToast(`A ${cat} with this title already exists!`, 'error');
                return;
            }

            arr.push(vals);
            logAction('add', cat, vals.title, 'success');
            showToast(`${vals.title} added successfully!`, 'success');
            renderAddFields(); 
        });

        // --- UPDATE RECORD ---
        const updateCatSelect = document.getElementById('admin-update-category');
        const updateSearchInput = document.getElementById('admin-update-search');
        const updateSearchBtn = document.getElementById('admin-update-search-btn');
        const updateFieldsContainer = document.getElementById('admin-update-fields');
        const updateSubmitBtn = document.getElementById('admin-update-submit-btn');

        if (updateCatSelect) updateCatSelect.addEventListener('change', () => {
            updateFieldsContainer.style.display = 'none';
            updateSubmitBtn.style.display = 'none';
            adminUpdateTarget = null;
        });

        if (updateSearchBtn) updateSearchBtn.addEventListener('click', () => {
            const cat = updateCatSelect.value;
            const query = updateSearchInput.value.trim().toLowerCase();
            if (!query) return;

            const arr = getDataArray(cat);
            const index = arr.findIndex(item => item.title.toLowerCase().includes(query));

            if (index === -1) {
                showToast(`No ${cat} found matching "${query}"`, 'error');
                updateFieldsContainer.style.display = 'none';
                updateSubmitBtn.style.display = 'none';
                adminUpdateTarget = null;
            } else {
                adminUpdateTarget = { category: cat, index: index };
                renderFormFields('admin-update-fields', getFields(cat), arr[index]);
                updateSubmitBtn.style.display = 'inline-flex';
                showToast('Record found. Ready to update.', 'info');
            }
        });

        if (updateSubmitBtn) updateSubmitBtn.addEventListener('click', () => {
            if (!adminUpdateTarget) return;
            const { category, index } = adminUpdateTarget;
            const fields = getFields(category);
            const vals = readFormValues('admin-update-fields', fields);

            for (const f of fields) {
                if (f.required && !vals[f.key]) {
                    showToast(`"${f.label}" is required.`, 'error');
                    return;
                }
            }

            const arr = getDataArray(category);
            arr[index] = vals; 

            logAction('update', category, vals.title, 'success');
            showToast(`${vals.title} updated successfully!`, 'success');
            
            updateFieldsContainer.style.display = 'none';
            updateSubmitBtn.style.display = 'none';
            updateSearchInput.value = '';
            adminUpdateTarget = null;
        });

        // --- DELETE RECORD ---
        const deleteCatSelect = document.getElementById('admin-delete-category');
        const deleteSearchInput = document.getElementById('admin-delete-search');
        const deleteSearchBtn = document.getElementById('admin-delete-search-btn');
        
        const deleteModal = document.getElementById('admin-delete-modal');
        const deleteModalTitle = document.getElementById('modal-delete-title');
        const deleteModalCancel = document.getElementById('admin-modal-cancel');
        const deleteModalConfirm = document.getElementById('admin-modal-confirm');

        if (deleteSearchBtn) deleteSearchBtn.addEventListener('click', () => {
            const cat = deleteCatSelect.value;
            const query = deleteSearchInput.value.trim().toLowerCase();
            if (!query) return;

            const arr = getDataArray(cat);
            const index = arr.findIndex(item => item.title.toLowerCase().includes(query));

            if (index === -1) {
                showToast(`No ${cat} found matching "${query}"`, 'error');
                adminDeleteTarget = null;
            } else {
                adminDeleteTarget = { category: cat, index: index, title: arr[index].title };
                deleteModalTitle.textContent = arr[index].title;
                deleteModal.classList.add('show');
            }
        });

        if(deleteModalCancel) {
            deleteModalCancel.addEventListener('click', () => {
                deleteModal.classList.remove('show');
                adminDeleteTarget = null;
            });
        }

        if (deleteModalConfirm) {
            deleteModalConfirm.addEventListener('click', () => {
                if (!adminDeleteTarget) return;
                const { category, index, title } = adminDeleteTarget;
                const arr = getDataArray(category);
                
                arr.splice(index, 1);
                
                logAction('delete', category, title, 'warning');
                showToast(`${title} deleted successfully!`, 'success');
                
                deleteModal.classList.remove('show');
                deleteSearchInput.value = '';
                adminDeleteTarget = null;
            });
        }

        // --- STATISTICS ---
        function renderStats() {
            const container = document.getElementById('admin-stats-layout');
            if (!container) return;

            const bc = booksData.length;
            const mc = moviesData.length;
            const gc = gamesData.length;
            const tc = bc + mc + gc;

            // Compute most common genre
            const genreCount = {};
            [...booksData, ...moviesData, ...gamesData].forEach(item => {
                if(item.genre) {
                    genreCount[item.genre] = (genreCount[item.genre] || 0) + 1;
                }
            });
            let maxGenre = 'None', maxGCount = 0, uniqueGenres = 0;
            for(const g in genreCount) {
                uniqueGenres++;
                if(genreCount[g] > maxGCount) {
                    maxGCount = genreCount[g];
                    maxGenre = g;
                }
            }

            // High rating (just picking randomly or first high rating item for demo)
            let highItem = 'The Matrix';
            if(moviesData.length > 0) highItem = moviesData[0].title;

            // Last Backup
            const lastBackup = localStorage.getItem('smartmatch_last_backup') || 'Never';

            let html = `
                <div class="admin-stats-row">
                    <div class="stat-box">
                        <div class="stat-box-icon books">📚</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value">${bc}</span>
                            <span class="stat-box-label">Total Books</span>
                        </div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-box-icon movies">🎬</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value">${mc}</span>
                            <span class="stat-box-label">Total Movies</span>
                        </div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-box-icon games">🎮</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value">${gc}</span>
                            <span class="stat-box-label">Total Games</span>
                        </div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-box-icon total">📦</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value">${tc}</span>
                            <span class="stat-box-label">Total Records</span>
                        </div>
                    </div>
                </div>
                <div class="admin-stats-row">
                    <div class="stat-box">
                        <div class="stat-box-icon genre">🌟</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value" style="font-size: 1.5rem;">${maxGenre}</span>
                            <span class="stat-box-label">Top Genre</span>
                        </div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-box-icon unique">🎨</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value">${uniqueGenres}</span>
                            <span class="stat-box-label">Unique Genres</span>
                        </div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-box-icon rating">⭐</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value" style="font-size: 1.2rem;">${highItem}</span>
                            <span class="stat-box-label">Featured Item</span>
                        </div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-box-icon backup">💾</div>
                        <div class="stat-box-content">
                            <span class="stat-box-value" style="font-size: 1.1rem; line-height: 1.2;">${lastBackup.split(',')[0]}<br><small style="font-size:0.75rem">${lastBackup.split(',')[1]||''}</small></span>
                            <span class="stat-box-label">Last Backup</span>
                        </div>
                    </div>
                </div>
            `;
            container.innerHTML = html;
        }

        // --- BACKUP ---
        const backupBtn = document.getElementById('admin-backup-btn');
        const backupSpinner = document.getElementById('backup-spinner');
        const lastBackupText = document.getElementById('last-backup-text');
        
        // init display of last backup
        const storedLastBackup = localStorage.getItem('smartmatch_last_backup');
        if(storedLastBackup && lastBackupText) lastBackupText.textContent = `Last Backup: ${storedLastBackup}`;

        if (backupBtn) backupBtn.addEventListener('click', () => {
            backupBtn.style.display = 'none';
            backupSpinner.style.display = 'block';

            // Simulate progress animation for 1.5 seconds
            setTimeout(() => {
                const payload = {
                    books: booksData,
                    movies: moviesData,
                    games: gamesData,
                    timestamp: new Date().toISOString()
                };
                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
                const dlAnchorElem = document.createElement('a');
                dlAnchorElem.setAttribute("href", dataStr);
                dlAnchorElem.setAttribute("download", "smartmatch_backup_" + Date.now() + ".json");
                dlAnchorElem.click();

                const nowStr = new Date().toLocaleString();
                localStorage.setItem('smartmatch_last_backup', nowStr);
                if(lastBackupText) lastBackupText.textContent = `Last Backup: ${nowStr}`;

                logAction('backup', 'System', 'Exported JSON Database', 'success');
                showToast('Backup downloaded successfully', 'success');
                
                backupBtn.style.display = 'inline-flex';
                backupSpinner.style.display = 'none';
                renderStats(); // Update backup time in stats if we switch tabs
            }, 1500);
        });

        // --- LOGS ---
        const logFilter = document.getElementById('admin-log-filter');
        
        function renderLog() {
            const tbody = document.getElementById('admin-log-tbody');
            if (!tbody) return;
            
            const filterVal = logFilter ? logFilter.value : 'all';
            
            tbody.innerHTML = '';
            
            const filteredLogs = adminLogEntries.filter(log => {
                if(filterVal === 'all') return true;
                return log.type === filterVal;
            });

            if (filteredLogs.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; opacity:0.5;">No actions recorded yet.</td></tr>`;
                return;
            }
            
            filteredLogs.forEach(entry => {
                const tr = document.createElement('tr');
                
                let actionStr = (entry.type || 'System').toUpperCase();
                let catStr = entry.category || '-';
                let titleStr = entry.title || '-';
                
                let badgeClass = 'info';
                if(entry.status === 'success') badgeClass = 'success';
                if(entry.status === 'warning') badgeClass = 'warning';
                if(entry.status === 'error') badgeClass = 'danger';

                tr.innerHTML = `
                    <td style="font-family:monospace; font-size:0.8rem; opacity:0.8;">${entry.time}</td>
                    <td style="font-weight:600;">${actionStr}</td>
                    <td style="text-transform:capitalize;">${catStr}</td>
                    <td>${titleStr}</td>
                    <td><span class="status-badge ${badgeClass}">${entry.status || 'info'}</span></td>
                `;
                tbody.appendChild(tr);
            });
        }
        
        if (logFilter) logFilter.addEventListener('change', renderLog);

    })();
});
