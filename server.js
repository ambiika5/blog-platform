const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Database = require('./data/database');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'premium_blog_platform_secret_key_12345';

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Authentication Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token.' });
    }
    req.user = user;
    next();
  });
}

// Helper to generate JWT
function generateToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

// --- AUTHENTICATION ENDPOINTS ---

// Register User
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, avatarUrl } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required.' });
    }

    if (username.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters long.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    // Check if user exists
    const existingUser = Database.getUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'A user with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = Database.createUser({
      username,
      email,
      passwordHash,
      avatarUrl
    });

    const token = generateToken(newUser);

    res.status(201).json({
      message: 'Registration successful!',
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        avatarUrl: newUser.avatarUrl
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'An error occurred during registration.' });
  }
});

// Login User
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = Database.getUserByEmail(email);
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const token = generateToken(user);

    res.json({
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatarUrl
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'An error occurred during login.' });
  }
});

// Get Current User (Me)
app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = Database.getUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl
  });
});


// --- POSTS ENDPOINTS ---

// Get All Posts
app.get('/api/posts', (req, res) => {
  try {
    const posts = Database.getPosts();
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve posts.' });
  }
});

// Get Single Post
app.get('/api/posts/:id', (req, res) => {
  try {
    const post = Database.getPostById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    res.json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve post details.' });
  }
});

// Create Post
app.post('/api/posts', authenticateToken, (req, res) => {
  try {
    const { title, content, coverImage, tags } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    const newPost = Database.createPost({ title, content, coverImage, tags }, req.user.id);
    res.status(201).json(newPost);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create post.' });
  }
});

// Update Post
app.put('/api/posts/:id', authenticateToken, (req, res) => {
  try {
    const { title, content, coverImage, tags } = req.body;
    const post = Database.getPostById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const updated = Database.updatePost(req.params.id, { title, content, coverImage, tags }, req.user.id);
    res.json(updated);
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ error: 'Unauthorized to edit this post.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to update post.' });
  }
});

// Delete Post
app.delete('/api/posts/:id', authenticateToken, (req, res) => {
  try {
    const post = Database.getPostById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const success = Database.deletePost(req.params.id, req.user.id);
    if (success) {
      res.json({ message: 'Post and comments deleted successfully.' });
    } else {
      res.status(500).json({ error: 'Failed to delete post.' });
    }
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ error: 'Unauthorized to delete this post.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to delete post.' });
  }
});


// --- COMMENTS ENDPOINTS ---

// Add Comment to Post
app.post('/api/posts/:postId/comments', authenticateToken, (req, res) => {
  try {
    const { content } = req.body;
    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }

    const comment = Database.createComment(req.params.postId, { content }, req.user.id);
    if (!comment) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    res.status(201).json(comment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add comment.' });
  }
});

// Delete Comment
app.delete('/api/comments/:id', authenticateToken, (req, res) => {
  try {
    const success = Database.deleteComment(req.params.id, req.user.id);
    if (success) {
      res.json({ message: 'Comment deleted successfully.' });
    } else {
      res.status(404).json({ error: 'Comment not found.' });
    }
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ error: 'Unauthorized to delete this comment.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to delete comment.' });
  }
});

// Fallback to index.html for SPA support
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
