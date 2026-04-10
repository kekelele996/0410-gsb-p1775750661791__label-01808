const express = require('express');
const cors = require('cors');

const app = express();

const CLIENT_URLS = (process.env.CLIENT_URL || "http://localhost:5173,http://localhost:5174").split(',').map(s => s.trim());

app.use(cors({
  origin: CLIENT_URLS
}));
app.use(express.json());

const sessionRoutes = require('./routes/sessions');
const replayRoutes = require('./routes/replay');

app.use('/api/sessions', sessionRoutes);
app.use('/api/replay', replayRoutes);

module.exports = app;
