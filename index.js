require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Todo = require('./model/todo');
const User = require('./model/user');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET;

const app = express();
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  if (req.url.startsWith('/api/')) req.url = req.url.slice(4);
  next();
});
app.use(async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    } else if (mongoose.connection.readyState !== 1) {
      await mongoose.connection.asPromise();
    }
  } catch (e) { console.error(e); }
  next();
});

const memoryTodos = new Map();
const mongoIsReady = () => mongoose.connection.readyState === 1;

const memoryTodo = (title, description, priority, status) => ({
  _id: require('crypto').randomUUID(),
  title,
  description,
  priority,
  status,
  completed: false,
  createdAt: new Date(),
  updatedAt: new Date()
});

app.get('/', (req, res) => {
  res.json({ message: 'Todo API is running' });
});
const auth = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) {
    return res.status(401).json({ message: 'Login required' });
  }
  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

app.post('/signup', async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already registered' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashedPassword });
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});
app.post('/login', async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

app.get('/todos', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

const order = { high: 0, normal: 1, low: 2 };
let all;
if (!mongoIsReady()) {
  all = [...memoryTodos.values()];
} else {
 all = await Todo.find({ user: req.userId }).lean();
}
all.sort((a, b) =>
 ((order[a.priority] ?? 1) - (order[b.priority] ?? 1)) ||
  (new Date(b.createdAt) - new Date(a.createdAt))
);
const totalTodos = all.length;
const todos = all.slice(skip, skip + limit);

    res.json({
      todos,
      totalTodos,
      totalPages: Math.ceil(totalTodos / limit),
      currentPage: page
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

app.post('/add', auth, async (req, res) => {
  try {
    const title = req.body.title?.trim();
    const description = req.body.description?.trim() || '';
    const priority = req.body.priority || 'normal';
    const status = req.body.status || 'pending';

    if (!title) {
      return res.status(400).json({ message: 'Title is required' });
    }

    if (!mongoIsReady()) {
      const todo = memoryTodo(title, description, priority, status);
      memoryTodos.set(todo._id, todo);
      return res.status(201).json(todo);
    }

   const todo = await Todo.create({ title, description, priority, status, user: req.userId });
    res.status(201).json(todo);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

app.put('/update/:id', auth, async (req, res) => {
  try {
    const title = req.body.title?.trim();
    const description = req.body.description?.trim() || '';
    const priority = req.body.priority;
    const status = req.body.status;
    const completed = req.body.completed;

    if (!title) {
      return res.status(400).json({ message: 'Title is required' });
    }

    if (!mongoIsReady()) {
      const todo = memoryTodos.get(req.params.id);
      if (!todo) {
        return res.status(404).json({ message: 'Todo not found' });
      }
      const updatedTodo = {
        ...todo,
        title,
        description,
        priority: priority || todo.priority,
        status: status || todo.status,
        completed: typeof completed === 'boolean' ? completed : todo.completed,
        updatedAt: new Date()
      };
      memoryTodos.set(req.params.id, updatedTodo);
      return res.json(updatedTodo);
    }

    const updateData = { title, description };
    if (priority) updateData.priority = priority;
    if (status) updateData.status = status;
    if (typeof completed === 'boolean') updateData.completed = completed;

    const todo = await Todo.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!todo) {
      return res.status(404).json({ message: 'Todo not found' });
    }

    res.json(todo);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});
app.delete('/delete/:id', auth, async (req, res) => {
  try {
    if (!mongoIsReady()) {
      if (!memoryTodos.has(req.params.id)) {
        return res.status(404).json({ message: 'Todo not found' });
      }
      memoryTodos.delete(req.params.id);
      return res.json({ message: 'Todo deleted' });
    }

    const todo = await Todo.findByIdAndDelete(req.params.id);
    if (!todo) {
      return res.status(404).json({ message: 'Todo not found' });
    }

    res.json({ message: 'Todo deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

if (!process.env.MONGO_URI) {
  console.error('MONGO_URI is missing in the .env file');
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected!');
  })
  .catch((error) => {
    console.error('MongoDB error:', error.message);
  });

const PORT = process.env.PORT || 5000;
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
module.exports = app;