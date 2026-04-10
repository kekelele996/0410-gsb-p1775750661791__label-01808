const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
require('dotenv').config();

const app = require('./app');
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

// 导入 Socket 处理
const socketHandler = require('./services/socketHandler');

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
