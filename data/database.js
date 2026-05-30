const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'db.json');

// Initialize database with default schema if it doesn't exist
function initDB() {
  if (!fs.existsSync(DB_PATH)) {
    const defaultData = {
      users: [],
      posts: [],
      comments: []
    };
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(defaultData, null, 2), 'utf8');
  }
}

// Read database from file
function readData() {
  try {
    initDB();
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database:", err);
    return { users: [], posts: [], comments: [] };
  }
}

// Write database to file (atomically to prevent corruption)
function writeData(data) {
  try {
    const tempPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, DB_PATH);
  } catch (err) {
    console.error("Error writing database:", err);
    throw new Error("Database write failure");
  }
}

const Database = {
  // --- USERS ---
  getUsers() {
    return readData().users;
  },

  getUserById(id) {
    return this.getUsers().find(u => u.id === id);
  },

  getUserByEmail(email) {
    return this.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
  },

  createUser(user) {
    const data = readData();
    const newUser = {
      id: 'usr_' + Math.random().toString(36).substr(2, 9),
      username: user.username,
      email: user.email,
      passwordHash: user.passwordHash,
      avatarUrl: user.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.username)}`,
      createdAt: new Date().toISOString()
    };
    data.users.push(newUser);
    writeData(data);
    return newUser;
  },

  // --- POSTS ---
  getPosts() {
    const data = readData();
    // Resolve post author and comments count
    return data.posts.map(post => {
      const author = data.users.find(u => u.id === post.authorId);
      const postComments = data.comments.filter(c => c.postId === post.id);
      return {
        ...post,
        author: author ? { id: author.id, username: author.username, avatarUrl: author.avatarUrl } : null,
        commentsCount: postComments.length
      };
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  getPostById(id) {
    const data = readData();
    const post = data.posts.find(p => p.id === id);
    if (!post) return null;

    const author = data.users.find(u => u.id === post.authorId);
    const postComments = data.comments
      .filter(c => c.postId === id)
      .map(c => {
        const commentAuthor = data.users.find(u => u.id === c.authorId);
        return {
          ...c,
          author: commentAuthor ? { id: commentAuthor.id, username: commentAuthor.username, avatarUrl: commentAuthor.avatarUrl } : null
        };
      })
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    return {
      ...post,
      author: author ? { id: author.id, username: author.username, avatarUrl: author.avatarUrl } : null,
      comments: postComments
    };
  },

  createPost(postData, authorId) {
    const data = readData();
    const newPost = {
      id: 'post_' + Math.random().toString(36).substr(2, 9),
      title: postData.title,
      content: postData.content,
      excerpt: postData.excerpt || postData.content.substring(0, 150) + (postData.content.length > 150 ? '...' : ''),
      coverImage: postData.coverImage || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=800&auto=format&fit=crop&q=60',
      tags: Array.isArray(postData.tags) ? postData.tags : (postData.tags ? postData.tags.split(',').map(t => t.trim()) : []),
      authorId: authorId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    data.posts.push(newPost);
    writeData(data);
    return newPost;
  },

  updatePost(id, postData, authorId) {
    const data = readData();
    const postIdx = data.posts.findIndex(p => p.id === id);
    if (postIdx === -1) return null;
    
    // Authorization check
    if (data.posts[postIdx].authorId !== authorId) {
      throw new Error("Unauthorized");
    }

    const updatedPost = {
      ...data.posts[postIdx],
      title: postData.title || data.posts[postIdx].title,
      content: postData.content || data.posts[postIdx].content,
      excerpt: postData.excerpt || (postData.content ? postData.content.substring(0, 150) + (postData.content.length > 150 ? '...' : '') : data.posts[postIdx].excerpt),
      coverImage: postData.coverImage !== undefined ? postData.coverImage : data.posts[postIdx].coverImage,
      tags: postData.tags !== undefined ? (Array.isArray(postData.tags) ? postData.tags : postData.tags.split(',').map(t => t.trim())) : data.posts[postIdx].tags,
      updatedAt: new Date().toISOString()
    };

    data.posts[postIdx] = updatedPost;
    writeData(data);
    return updatedPost;
  },

  deletePost(id, authorId) {
    const data = readData();
    const post = data.posts.find(p => p.id === id);
    if (!post) return false;

    // Authorization check
    if (post.authorId !== authorId) {
      throw new Error("Unauthorized");
    }

    // Delete post comments
    data.comments = data.comments.filter(c => c.postId !== id);
    // Delete the post
    data.posts = data.posts.filter(p => p.id !== id);

    writeData(data);
    return true;
  },

  // --- COMMENTS ---
  createComment(postId, commentData, authorId) {
    const data = readData();
    
    // Check if post exists
    const postExists = data.posts.some(p => p.id === postId);
    if (!postExists) return null;

    const newComment = {
      id: 'cmt_' + Math.random().toString(36).substr(2, 9),
      postId: postId,
      authorId: authorId,
      content: commentData.content,
      createdAt: new Date().toISOString()
    };
    
    data.comments.push(newComment);
    writeData(data);

    // Return comment with author details
    const author = data.users.find(u => u.id === authorId);
    return {
      ...newComment,
      author: author ? { id: author.id, username: author.username, avatarUrl: author.avatarUrl } : null
    };
  },

  deleteComment(commentId, userId) {
    const data = readData();
    const commentIdx = data.comments.findIndex(c => c.id === commentId);
    if (commentIdx === -1) return false;

    const comment = data.comments[commentIdx];
    const post = data.posts.find(p => p.id === comment.postId);

    // Comment owner or post owner can delete comments
    const isCommentOwner = comment.authorId === userId;
    const isPostOwner = post && post.authorId === userId;

    if (!isCommentOwner && !isPostOwner) {
      throw new Error("Unauthorized");
    }

    data.comments.splice(commentIdx, 1);
    writeData(data);
    return true;
  }
};

module.exports = Database;
