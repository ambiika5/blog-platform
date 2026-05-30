// --- App State ---
let state = {
  currentUser: API.getUser(),
  posts: [],
  currentPost: null
};

// --- Toast Notifications System ---
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  // Icon based on type
  let iconName = 'info';
  if (type === 'success') iconName = 'check-circle';
  if (type === 'error') iconName = 'alert-triangle';

  toast.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <div class="toast-message">${message}</div>
    <button class="toast-close"><i data-lucide="x"></i></button>
  `;

  container.appendChild(toast);
  lucide.createIcons({ attrs: { class: 'lucide-icon' } });

  // Close button functionality
  toast.querySelector('.toast-close').addEventListener('click', () => {
    toast.style.animation = 'fadeOut 0.2s forwards';
    setTimeout(() => toast.remove(), 200);
  });

  // Self destruct
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.animation = 'fadeOut 0.3s forwards';
      setTimeout(() => toast.remove(), 300);
    }
  }, 4000);
}

// --- Navigation & Auth Layout Helper ---
function updateNavbar() {
  const navLinks = document.getElementById('nav-links');
  const navAuth = document.getElementById('nav-auth');
  
  if (!navLinks || !navAuth) return;

  // Active link helper
  const hash = window.location.hash || '#feed';
  const getActiveClass = (path) => hash.startsWith(path) ? 'active' : '';

  // Render main nav links
  navLinks.innerHTML = `
    <a href="#feed" class="nav-link ${getActiveClass('#feed')}">
      <i data-lucide="layout-grid"></i> Feed
    </a>
  `;

  // Render auth details
  if (state.currentUser) {
    navLinks.innerHTML += `
      <a href="#create" class="nav-link ${getActiveClass('#create')}">
        <i data-lucide="plus-circle"></i> New Post
      </a>
    `;
    
    navAuth.innerHTML = `
      <div class="user-profile-nav" id="logout-trigger">
        <img class="user-avatar" src="${state.currentUser.avatarUrl}" alt="${state.currentUser.username}">
        <span class="user-name-nav">${state.currentUser.username}</span>
        <i data-lucide="log-out" style="width: 16px; color: var(--text-secondary);"></i>
      </div>
    `;

    document.getElementById('logout-trigger').addEventListener('click', () => {
      API.logout();
      state.currentUser = null;
      showToast('Logged out successfully.', 'info');
      updateNavbar();
      window.location.hash = '#feed';
    });
  } else {
    navAuth.innerHTML = `
      <a href="#login" class="btn btn-secondary"><i data-lucide="log-in"></i> Sign In</a>
      <a href="#register" class="btn btn-primary"><i data-lucide="user-plus"></i> Join</a>
    `;
  }

  lucide.createIcons();
}

// --- HTML Render Views ---

const View = {
  loading() {
    return `
      <div class="loader-container">
        <div class="loader"></div>
      </div>
    `;
  },

  feed(posts) {
    let postsHTML = '';
    
    if (posts.length === 0) {
      postsHTML = `
        <div class="empty-state glass-card">
          <i data-lucide="folder-open"></i>
          <h3>No posts yet</h3>
          <p>Be the first one to share your thoughts with the world!</p>
          ${state.currentUser 
            ? `<a href="#create" class="btn btn-primary"><i data-lucide="plus"></i> Write First Post</a>` 
            : `<a href="#login" class="btn btn-primary"><i data-lucide="log-in"></i> Sign In to Write</a>`}
        </div>
      `;
    } else {
      postsHTML = `
        <div class="posts-grid">
          ${posts.map(post => {
            const formattedDate = new Date(post.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            });
            const readTime = Math.max(1, Math.ceil(post.content.split(/\s+/).length / 200));

            return `
              <article class="post-card glass-card fade-in">
                <div class="card-img-wrapper">
                  <img src="${post.coverImage}" alt="${post.title}" class="card-img" onerror="this.src='https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=800&auto=format&fit=crop&q=60'">
                  <div class="card-tags">
                    ${post.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                  </div>
                </div>
                <div class="card-content">
                  <div class="card-meta">
                    <span>${formattedDate}</span>
                    <span class="card-meta-dot"></span>
                    <span>${readTime} min read</span>
                  </div>
                  <a href="#post/${post.id}"><h3 class="card-title">${escapeHTML(post.title)}</h3></a>
                  <p class="card-excerpt">${escapeHTML(post.excerpt)}</p>
                  <div class="card-footer">
                    <div class="card-author">
                      <img src="${post.author ? post.author.avatarUrl : 'https://api.dicebear.com/7.x/bottts/svg'}" alt="${post.author ? post.author.username : 'Deleted User'}" class="author-avatar-sm">
                      <span class="author-name-sm">${post.author ? escapeHTML(post.author.username) : 'Deleted User'}</span>
                    </div>
                    <a href="#post/${post.id}#comments" class="card-comments-link">
                      <i data-lucide="message-square" style="width: 16px;"></i>
                      <span>${post.commentsCount || 0}</span>
                    </a>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    return `
      <div class="feed-header">
        <div class="feed-title">
          <h1>Explore Stories</h1>
          <p>Thoughts, articles, and insights from the community.</p>
        </div>
        ${state.currentUser ? `
          <a href="#create" class="btn btn-primary"><i data-lucide="plus"></i> Write Story</a>
        ` : ''}
      </div>
      ${postsHTML}
    `;
  },

  postDetail(post) {
    const formattedDate = new Date(post.createdAt).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    
    const isAuthor = state.currentUser && post.author && state.currentUser.id === post.author.id;

    // Build comment listing
    const commentsListHTML = post.comments.length === 0 
      ? `<p class="text-muted" style="text-align: center; padding: 2rem 0;" id="no-comments-msg">No comments yet. Start the conversation!</p>`
      : `
        <div class="comments-list" id="comments-list">
          ${post.comments.map(c => {
            const isCommentAuthor = state.currentUser && c.authorId === state.currentUser.id;
            const isPostAuthor = state.currentUser && post.author && state.currentUser.id === post.author.id;
            const canDeleteComment = isCommentAuthor || isPostAuthor;
            
            return `
              <div class="comment-card glass-card" id="comment-${c.id}">
                <img src="${c.author ? c.author.avatarUrl : 'https://api.dicebear.com/7.x/bottts/svg'}" alt="${c.author ? c.author.username : 'User'}" class="comment-avatar">
                <div class="comment-content-wrapper">
                  <div class="comment-meta">
                    <span class="comment-author-name">${c.author ? escapeHTML(c.author.username) : 'Deleted User'}</span>
                    <div style="display:flex; align-items:center; gap: 0.75rem;">
                      <span class="comment-date">${new Date(c.createdAt).toLocaleDateString()}</span>
                      ${canDeleteComment ? `
                        <button class="btn-text btn-danger btn-icon-only delete-comment-btn" data-comment-id="${c.id}" style="width: 24px; height: 24px;">
                          <i data-lucide="trash-2" style="width: 14px;"></i>
                        </button>
                      ` : ''}
                    </div>
                  </div>
                  <div class="comment-body">${escapeHTML(c.content)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

    // Comment box
    const commentFormHTML = state.currentUser 
      ? `
        <div class="comment-form-wrapper">
          <form id="comment-form" style="display: flex; flex-direction: column; gap: 0.75rem;">
            <div class="form-group" style="margin-bottom: 0;">
              <textarea id="comment-textarea" class="input-control" placeholder="Share your thoughts on this story..." required></textarea>
            </div>
            <div style="display: flex; justify-content: flex-end;">
              <button type="submit" class="btn btn-primary" id="comment-submit-btn">
                <i data-lucide="send"></i> Post Comment
              </button>
            </div>
          </form>
        </div>
      `
      : `
        <div class="comment-form-wrapper">
          <p class="comment-auth-prompt">
            Please <a href="#login">Sign In</a> or <a href="#register">Register</a> to join the conversation.
          </p>
        </div>
      `;

    return `
      <div class="post-detail-container">
        <a href="#feed" class="btn btn-secondary post-back-btn"><i data-lucide="arrow-left"></i> Back to Feed</a>
        
        <img src="${post.coverImage}" alt="${post.title}" class="post-cover-image" onerror="this.style.display='none'">
        
        <article>
          <header class="post-header">
            <div class="post-tags">
              ${post.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
            </div>
            <h1 class="post-detail-title">${escapeHTML(post.title)}</h1>
            
            <div class="post-detail-meta">
              <div class="post-author-info">
                <img src="${post.author ? post.author.avatarUrl : 'https://api.dicebear.com/7.x/bottts/svg'}" alt="${post.author ? post.author.username : 'User'}" class="author-avatar-md">
                <div class="author-meta-details">
                  <span class="author-name-md">${post.author ? escapeHTML(post.author.username) : 'Deleted User'}</span>
                  <span class="post-date-md">Published on ${formattedDate}</span>
                </div>
              </div>
              
              ${isAuthor ? `
                <div class="post-actions">
                  <a href="#edit/${post.id}" class="btn btn-secondary"><i data-lucide="edit-2"></i> Edit</a>
                  <button class="btn btn-danger" id="delete-post-btn"><i data-lucide="trash-2"></i> Delete</button>
                </div>
              ` : ''}
            </div>
          </header>
          
          <div class="post-body">${escapeHTML(post.content)}</div>
        </article>

        <!-- Comments Section -->
        <section class="comments-section" id="comments">
          <h2 class="comments-header-title">
            <i data-lucide="message-circle"></i> 
            Discussion (<span id="comments-count">${post.comments.length}</span>)
          </h2>
          
          ${commentFormHTML}
          ${commentsListHTML}
        </section>
      </div>
    `;
  },

  postForm(post = null) {
    const isEdit = post !== null;
    return `
      <div class="editor-container glass-card">
        <div class="editor-header">
          <h2 class="editor-title">${isEdit ? 'Edit Story' : 'Write a New Story'}</h2>
        </div>
        
        <form id="post-editor-form">
          <div class="form-group">
            <label class="form-label" for="post-title">Title</label>
            <input type="text" id="post-title" class="input-control" placeholder="Enter an engaging title..." value="${isEdit ? escapeAttr(post.title) : ''}" required>
          </div>
          
          <div class="form-group">
            <label class="form-label" for="post-cover">Cover Image URL</label>
            <input type="url" id="post-cover" class="input-control" placeholder="https://images.unsplash.com/photo-..." value="${isEdit ? escapeAttr(post.coverImage) : ''}">
            <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.2rem;">Leave empty for a default cozy blogging image.</p>
          </div>

          <div class="form-group">
            <label class="form-label" for="post-tags">Tags (Comma-separated)</label>
            <input type="text" id="post-tags" class="input-control" placeholder="tech, lifestyle, design" value="${isEdit ? escapeAttr(post.tags.join(', ')) : ''}">
          </div>

          <div class="form-group">
            <label class="form-label" for="post-content">Story Content</label>
            <textarea id="post-content" class="input-control" placeholder="Tell your story. Support paragraphs with simple blank lines..." required>${isEdit ? escapeHTML(post.content) : ''}</textarea>
          </div>

          <div class="editor-actions">
            <a href="${isEdit ? `#post/${post.id}` : '#feed'}" class="btn btn-secondary">Cancel</a>
            <button type="submit" class="btn btn-primary">
              <i data-lucide="check"></i> ${isEdit ? 'Update Story' : 'Publish Story'}
            </button>
          </div>
        </form>
      </div>
    `;
  },

  login() {
    return `
      <div class="auth-container glass-card fade-in">
        <div class="auth-header">
          <h1>Welcome Back</h1>
          <p>Sign in to continue publishing and commenting</p>
        </div>
        
        <form id="login-form">
          <div class="form-group">
            <label class="form-label" for="login-email">Email Address</label>
            <input type="email" id="login-email" class="input-control" placeholder="name@domain.com" required autocomplete="email">
          </div>
          
          <div class="form-group">
            <label class="form-label" for="login-password">Password</label>
            <input type="password" id="login-password" class="input-control" placeholder="••••••••" required autocomplete="current-password">
          </div>
          
          <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 1rem;">
            <i data-lucide="log-in"></i> Sign In
          </button>
        </form>
        
        <div class="auth-footer">
          Don't have an account? <a href="#register">Register Here</a>
        </div>
      </div>
    `;
  },

  register() {
    return `
      <div class="auth-container glass-card fade-in">
        <div class="auth-header">
          <h1>Create Account</h1>
          <p>Join ScribeMind to publish and share stories</p>
        </div>
        
        <form id="register-form">
          <div style="display: flex; gap: 1rem; align-items: center; margin-bottom: 1.25rem;">
            <div style="flex: 1;">
              <div class="form-group" style="margin-bottom: 0;">
                <label class="form-label" for="register-username">Username</label>
                <input type="text" id="register-username" class="input-control" placeholder="yourname" required autocomplete="username">
              </div>
            </div>
            <div style="text-align: center;">
              <div style="font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 0.25rem;">Avatar Preview</div>
              <img id="avatar-preview" src="https://api.dicebear.com/7.x/bottts/svg?seed=new-user" class="user-avatar" style="width: 50px; height: 50px; border: 2px solid var(--primary); padding: 2px;">
            </div>
          </div>
          
          <div class="form-group">
            <label class="form-label" for="register-email">Email Address</label>
            <input type="email" id="register-email" class="input-control" placeholder="name@domain.com" required autocomplete="email">
          </div>
          
          <div class="form-group">
            <label class="form-label" for="register-password">Password</label>
            <input type="password" id="register-password" class="input-control" placeholder="At least 6 characters" required autocomplete="new-password">
          </div>
          
          <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 1rem;">
            <i data-lucide="user-plus"></i> Register Account
          </button>
        </form>
        
        <div class="auth-footer">
          Already have an account? <a href="#login">Sign In</a>
        </div>
      </div>
    `;
  }
};

// --- View Router Controller ---

async function router() {
  const appContainer = document.getElementById('app');
  if (!appContainer) return;

  const rawHash = window.location.hash || '#feed';
  updateNavbar();

  // Route matches
  // #feed
  if (rawHash === '#feed' || rawHash === '') {
    appContainer.innerHTML = View.loading();
    try {
      const posts = await API.getPosts();
      appContainer.innerHTML = View.feed(posts);
      lucide.createIcons();
    } catch (err) {
      showToast('Failed to fetch posts.', 'error');
      appContainer.innerHTML = `<div class="empty-state glass-card"><p>Failed to load feed. Refresh to try again.</p></div>`;
    }
    return;
  }

  // #login
  if (rawHash === '#login') {
    if (state.currentUser) {
      window.location.hash = '#feed';
      return;
    }
    appContainer.innerHTML = View.login();
    setupLoginListeners();
    lucide.createIcons();
    return;
  }

  // #register
  if (rawHash === '#register') {
    if (state.currentUser) {
      window.location.hash = '#feed';
      return;
    }
    appContainer.innerHTML = View.register();
    setupRegisterListeners();
    lucide.createIcons();
    return;
  }

  // #create
  if (rawHash === '#create') {
    if (!state.currentUser) {
      showToast('Please sign in to write a story.', 'warning');
      window.location.hash = '#login';
      return;
    }
    appContainer.innerHTML = View.postForm();
    setupEditorListeners();
    lucide.createIcons();
    return;
  }

  // #post/:id
  if (rawHash.startsWith('#post/')) {
    const parts = rawHash.split('/');
    const idWithAnchor = parts[1];
    // Strip hash anchors (like #comments) if they exist
    const id = idWithAnchor.split('#')[0];
    
    appContainer.innerHTML = View.loading();
    try {
      const post = await API.getPostById(id);
      state.currentPost = post;
      appContainer.innerHTML = View.postDetail(post);
      setupDetailListeners(post);
      lucide.createIcons();
      
      // Scroll to comments if hash requests it
      if (idWithAnchor.includes('#comments')) {
        const commentsSec = document.getElementById('comments');
        if (commentsSec) {
          commentsSec.scrollIntoView({ behavior: 'smooth' });
        }
      }
    } catch (err) {
      showToast('Post not found or database error.', 'error');
      window.location.hash = '#feed';
    }
    return;
  }

  // #edit/:id
  if (rawHash.startsWith('#edit/')) {
    if (!state.currentUser) {
      showToast('Please sign in to edit stories.', 'warning');
      window.location.hash = '#login';
      return;
    }
    const id = rawHash.split('/')[1];
    appContainer.innerHTML = View.loading();
    try {
      const post = await API.getPostById(id);
      if (!post.author || post.author.id !== state.currentUser.id) {
        showToast('You are not authorized to edit this story.', 'error');
        window.location.hash = `#post/${id}`;
        return;
      }
      appContainer.innerHTML = View.postForm(post);
      setupEditorListeners(id);
      lucide.createIcons();
    } catch (err) {
      showToast('Failed to load post detail.', 'error');
      window.location.hash = '#feed';
    }
    return;
  }

  // Unknown route
  window.location.hash = '#feed';
}

// --- Dynamic Event Listeners Setup ---

function setupLoginListeners() {
  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
      const res = await API.login(email, password);
      state.currentUser = res.user;
      showToast(`Welcome back, ${res.user.username}!`, 'success');
      updateNavbar();
      window.location.hash = '#feed';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function setupRegisterListeners() {
  const form = document.getElementById('register-form');
  const usernameInput = document.getElementById('register-username');
  const avatarPreview = document.getElementById('avatar-preview');
  
  if (!form) return;

  // Real-time Avatar generator preview on username change
  if (usernameInput && avatarPreview) {
    usernameInput.addEventListener('input', (e) => {
      const seed = e.target.value.trim() || 'new-user';
      avatarPreview.src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(seed)}`;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const avatarUrl = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(username)}`;

    try {
      const res = await API.register(username, email, password, avatarUrl);
      state.currentUser = res.user;
      showToast(`Registration complete. Welcome, ${res.user.username}!`, 'success');
      updateNavbar();
      window.location.hash = '#feed';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function setupEditorListeners(editId = null) {
  const form = document.getElementById('post-editor-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('post-title').value.trim();
    const coverImage = document.getElementById('post-cover').value.trim();
    const tagsStr = document.getElementById('post-tags').value;
    const content = document.getElementById('post-content').value;

    const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t !== '') : [];

    const postData = { title, coverImage, tags, content };

    try {
      if (editId) {
        await API.updatePost(editId, postData);
        showToast('Story updated successfully!', 'success');
        window.location.hash = `#post/${editId}`;
      } else {
        const newPost = await API.createPost(postData);
        showToast('Story published successfully!', 'success');
        window.location.hash = `#post/${newPost.id}`;
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function setupDetailListeners(post) {
  // Delete Post Listener
  const deleteBtn = document.getElementById('delete-post-btn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (confirm('Are you absolutely sure you want to delete this story? This action is permanent.')) {
        try {
          await API.deletePost(post.id);
          showToast('Story and comments deleted.', 'info');
          window.location.hash = '#feed';
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  }

  // Comment Add Listener
  const commentForm = document.getElementById('comment-form');
  if (commentForm) {
    commentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const textarea = document.getElementById('comment-textarea');
      const submitBtn = document.getElementById('comment-submit-btn');
      const content = textarea.value.trim();
      
      if (!content) return;

      submitBtn.disabled = true;
      try {
        const comment = await API.addComment(post.id, content);
        showToast('Comment posted.', 'success');
        
        // Refresh details (re-render UI with comments)
        const updatedPost = await API.getPostById(post.id);
        state.currentPost = updatedPost;
        
        // Dynamic reload comment area instead of entire page to prevent visual flick
        document.getElementById('app').innerHTML = View.postDetail(updatedPost);
        setupDetailListeners(updatedPost);
        lucide.createIcons();
      } catch (err) {
        showToast(err.message, 'error');
        submitBtn.disabled = false;
      }
    });
  }

  // Comment Delete Listener (delegated to avoid duplicate handlers on re-render)
  const commentsList = document.getElementById('comments-list');
  if (commentsList && !commentsList.dataset.bindDeleteHandler) {
    commentsList.dataset.bindDeleteHandler = 'true';

    commentsList.addEventListener('click', async (e) => {
      const btn = e.target.closest('.delete-comment-btn');
      if (!btn) return;

      e.stopPropagation();
      const commentId = btn.getAttribute('data-comment-id');
      if (!commentId) return;

      if (confirm('Are you sure you want to delete this comment?')) {
        try {
          await API.deleteComment(commentId);
          showToast('Comment deleted.', 'info');

          // Refresh post detail
          const updatedPost = await API.getPostById(post.id);
          state.currentPost = updatedPost;
          document.getElementById('app').innerHTML = View.postDetail(updatedPost);
          setupDetailListeners(updatedPost);
          lucide.createIcons();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  }
}

// --- Text Utility Helpers ---

function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeAttr(str) {
  if (!str) return '';
  return str.replace(/"/g, '&quot;');
}

// --- Initialize App & Routing ---

window.addEventListener('hashchange', router);
window.addEventListener('load', async () => {
  // Check auth integrity on launch if token present
  if (API.getToken()) {
    try {
      const user = await API.getMe();
      state.currentUser = user;
    } catch {
      state.currentUser = null;
      showToast('Session expired. Please log in again.', 'info');
    }
  }
  router();
});
