require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Todo = require('./model/todo');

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

app.get('/todos', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    if (!mongoIsReady()) {
      const all = [...memoryTodos.values()].sort(
        (first, second) => second.createdAt - first.createdAt
      );
      return res.json({
        todos: all.slice(skip, skip + limit),
        totalTodos: all.length,
        totalPages: Math.ceil(all.length / limit),
        currentPage: page
      });
    }

    const totalTodos = await Todo.countDocuments();
    const todos = await Todo.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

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

app.post('/add', async (req, res) => {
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

    const todo = await Todo.create({ title, description, priority, status });
    res.status(201).json(todo);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

app.put('/update/:id', async (req, res) => {
  try {
    const title = req.body.title?.trim();
    const description = req.body.description?.trim() || '';
    const priority = req.body.priority;
    const status = req.body.status;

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
        updatedAt: new Date()
      };
      memoryTodos.set(req.params.id, updatedTodo);
      return res.json(updatedTodo);
    }

    const updateData = { title, description };
    if (priority) updateData.priority = priority;
    if (status) updateData.status = status;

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

app.delete('/delete/:id', async (req, res) => {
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