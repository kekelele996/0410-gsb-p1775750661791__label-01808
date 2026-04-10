const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// 支持多个前端来源（教师端 + 学生端）
const CLIENT_URLS = (process.env.CLIENT_URL || "http://localhost:5173,http://localhost:5174").split(',').map(s => s.trim());

// Socket.io 配置
const io = new Server(server, {
  cors: {
    origin: CLIENT_URLS,
    methods: ["GET", "POST"]
  }
});

// 中间件
app.use(cors({
  origin: CLIENT_URLS
}));
app.use(express.json());

// MongoDB 连接
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/code-collaboration', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.connection.on('connected', () => {
  console.log('✅ MongoDB 连接成功');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB 连接错误:', err);
});

// 导入路由和 Socket 处理
const sessionRoutes = require('./routes/sessions');
const replayRoutes = require('./routes/replay');
const socketHandler = require('./services/socketHandler');

app.use('/api/sessions', sessionRoutes);
app.use('/api/replay', replayRoutes);

// Socket.io 连接处理
io.on('connection', (socket) => {
  console.log('👤 新用户连接:', socket.id);
  socketHandler(io, socket);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 服务器运行在端口 ${PORT}`);
  console.log(`📡 允许的前端来源: ${CLIENT_URLS.join(', ')}`);
});
