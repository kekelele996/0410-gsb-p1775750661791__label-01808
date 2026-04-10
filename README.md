# 在线编程教育平台 - 代码实时协作与回放系统

## 1 How to Run

### 方式一：使用 Docker Compose（推荐）

1. **确保已安装 Docker 和 Docker Compose**
   ```bash
   docker --version
   docker-compose --version
   ```

2. **启动所有服务**
   ```bash
   docker-compose up --build -d
   ```

3. **查看服务状态**
   ```bash
   docker-compose ps
   ```

4. **查看日志**
   ```bash
   # 查看所有服务日志
   docker-compose logs -f
   
   # 查看特定服务日志
   docker-compose logs -f backend
   docker-compose logs -f frontend-teacher
   docker-compose logs -f frontend-student
   ```

5. **停止服务**
   ```bash
   docker-compose down
   ```

6. **访问应用**
   - 教师端：http://localhost:8081
   - 学生端：http://localhost:8082
   - 后端 API：http://localhost:3000

### 方式二：本地开发

1. **安装依赖**
   ```bash
   # 安装后端依赖
   cd backend && npm install && cd ..
   
   # 安装教师端依赖
   cd frontend-teacher && npm install && cd ..
   
   # 安装学生端依赖
   cd frontend-student && npm install && cd ..
   ```

2. **配置环境变量**
   
   在 `backend/` 下创建 `.env` 文件：
   ```env
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/code-collaboration
   CLIENT_URL=http://localhost:5173,http://localhost:5174
   ```

3. **启动 MongoDB**
   ```bash
   # macOS
   brew services start mongodb-community
   
   # Linux
   sudo systemctl start mongod
   ```

4. **启动开发服务器（分别启动三个终端）**
   ```bash
   # 终端 1：启动后端
   cd backend && node index.js
   
   # 终端 2：启动教师端（端口 5173）
   cd frontend-teacher && npm run dev
   
   # 终端 3：启动学生端（端口 5174）
   cd frontend-student && npm run dev
   ```

5. **访问应用**
   - 教师端：http://localhost:5173
   - 学生端：http://localhost:5174
   - 后端：http://localhost:3000

## 2 Services

### 服务架构

```
┌─────────────────────┐     ┌─────────────────────┐
│  frontend-teacher   │     │  frontend-student    │
│   (Nginx, 8081)     │     │   (Nginx, 8082)      │
│   👨‍🏫 教师端          │     │   👨‍🎓 学生端           │
└──────────┬──────────┘     └──────────┬───────────┘
           │                           │
           │   HTTP / WebSocket        │
           └─────────┬─────────────────┘
                     │
          ┌──────────▼──────────┐
          │      backend        │
          │   (Node.js, 3000)   │
          └──────────┬──────────┘
                     │
          ┌──────────▼──────────┐
          │      mongodb        │
          │   (Database, 27017) │
          └─────────────────────┘
```

### 服务说明

1. **frontend-teacher** (教师端)
   - 技术栈：React 18 + TypeScript + Monaco Editor + Vite
   - 端口：8081（Docker）/ 5173（开发）
   - 功能：会话管理（创建/删除）、代码编辑、代码保存、分享链接给学生、回放、学生行为分析
   - 容器：Nginx 提供静态文件服务

2. **frontend-student** (学生端)
   - 技术栈：React 18 + TypeScript + Monaco Editor + Vite
   - 端口：8082（Docker）/ 5174（开发）
   - 功能：通过链接加入会话、协同编辑代码、代码回放（快进/快退/倍速播放）
   - 容器：Nginx 提供静态文件服务

3. **backend** (后端服务)
   - 技术栈：Node.js + Express + Socket.io + MongoDB
   - 端口：3000
   - 功能：REST API、WebSocket 实时通信、操作序列存储
   - 数据库：MongoDB

4. **mongodb** (数据库)
   - 版本：MongoDB 7.0
   - 端口：27017
   - 数据持久化：Docker volume

### 跨平台支持

所有 Docker 镜像均支持：
- **ARM64** (Apple Silicon, M1/M2/M3)
- **AMD64** (Intel/AMD x86_64)

验证命令：
```bash
docker pull --platform linux/arm64 node:18-alpine
docker pull --platform linux/arm64 nginx:alpine
docker pull --platform linux/arm64 mongo:7.0
```

## 3 测试账号

本项目采用会话制，无需登录。系统会自动生成用户 ID：

- **教师身份**：访问教师端（8081），首次使用时自动分配 `teacher-{随机ID}`，保存到 `localStorage`。
- **学生身份**：访问学生端（8082），通过教师分享的链接加入会话，为每个会话自动分配 `student-{随机ID}`。

### 测试方法（重点）

以下步骤建议严格按顺序执行，方便验收人员快速验证功能：

#### 步骤 1：启动服务

```bash
docker-compose up --build -d
```

#### 步骤 2：教师端操作

1. 在浏览器 A 中访问教师端：
   - Docker 部署：`http://localhost:8081`
   - 本地开发：`http://localhost:5173`
2. 首页标题显示 **「👨‍🏫 教师端 - 代码协作教育平台」**
3. 点击 **「+ 创建新会话」**：
   - 填写标题（如：`JS 基础讲解`）
   - 选择语言（如：`JavaScript`）
   - 可选填写初始代码
4. 创建成功后跳转到编辑器页面，顶部显示：
   - 身份徽章：`👨‍🏫 教师`
   - 保存状态、保存按钮（💾）
   - **「🔗 分享给学生」** 按钮
   - **「🎬 回放」** 按钮
5. 在编辑器中输入代码，等待 3 秒观察自动保存状态变化
6. 点击 **「🔗 分享给学生」**，会提示"学生端链接已复制"

#### 步骤 3：学生端操作

1. 打开浏览器 B（建议使用无痕窗口或其他浏览器）
2. 访问学生端：
   - Docker 部署：`http://localhost:8082`
   - 本地开发：`http://localhost:5174`
3. 首页标题显示 **「👨‍🎓 学生端 - 代码协作教育平台」**
4. 将教师分享的链接粘贴到输入框，点击 **「加入会话」**
   - 或直接在浏览器中访问教师分享的链接（如 `http://localhost:8082/session/<sessionId>`）
5. 进入编辑器页面，顶部显示：
   - 身份徽章：`👨‍🎓 学生`
   - 学生 ID
6. 验证实时协作：
   - 在教师端输入代码 → 学生端实时同步
   - 在学生端输入代码 → 教师端实时同步

#### 步骤 4：代码保存验证

1. 教师端编辑代码，等待自动保存（状态变为 `✓ 已保存`）
2. 关闭浏览器窗口
3. 重新访问教师端首页，进入同一会话
4. 编辑器应加载最新保存的代码内容

#### 步骤 5：教师端回放与学生行为分析

1. 在教师端编辑器页面右上角点击 **「🎬 回放」**
2. 回放页面包含：
   - 只读代码编辑器：展示回放过程中的代码变化
   - 输入频率热力图：显示在进度条上方
   - 播放控制：⏪ 快退 5 秒、▶️ 播放/⏸️ 暂停、⏩ 快进 5 秒、倍速（0.5x/1x/1.5x/2x）
3. 回放页右上角下拉框：
   - 选择「全部操作」：回放所有人的操作
   - 选择某个学生：回放该学生的操作轨迹 + 热力图

#### 步骤 6：学生端回放

1. 在学生端编辑器页面右上角点击 **「🎬 回放」**
2. 学生回放页面包含：
   - 只读代码编辑器：展示回放过程中的代码变化
   - 输入频率热力图：显示在进度条上方
   - 播放控制：⏪ 快退 5 秒、▶️ 播放/⏸️ 暂停、⏩ 快进 5 秒、倍速（0.5x/1x/1.5x/2x）
3. 学生可通过回放查看教师和所有学生的完整编程过程

## 4 题目内容

我正在开发一个在线编程教育平台，需要实现一个基于 Web 的代码实时协作与回放系统。核心需求如下：

### 编辑器集成
- 集成 Monaco Editor（VS Code 核心）或 CodeMirror 6，要求支持多语言高亮及基础补全。

### 录制与回放机制
- 并非录制视频，而是通过记录操作指令（Operational Transformation）或状态快照，实现"代码流"的录制。
- 学生端需支持对老师编程过程的快进、快退和倍速播放。

### 学生行为分析
- 教师端需能回放学生的编程轨迹。
- 同时，需要根据单位时间内的 Input Events（输入频率）生成热力图或频率曲线，并展示在播放进度条上方。

### 技术栈偏好
- 考虑使用 Socket.io 进行实时同步，由 Redis 或 MongoDB 存储操作序列（Deltas）。
- 后端使用 Node.js。

---

## 功能特性

- ✅ Monaco Editor 集成，支持多语言高亮和代码补全
- ✅ 操作录制系统（基于 Operational Transformation）
- ✅ 代码回放功能（快进、快退、倍速播放）
- ✅ 学生行为分析（输入频率热力图）
- ✅ 实时协作同步（Socket.io）
- ✅ 操作序列存储（MongoDB）
- ✅ Docker 容器化部署（支持 ARM64 和 AMD64）
- ✅ 教师端与学生端独立部署

## 技术栈

### 前端（教师端 + 学生端）
- React 18 + TypeScript
- Monaco Editor
- Socket.io Client
- Vite
- Nginx (生产环境)

### 后端
- Node.js + Express
- Socket.io
- MongoDB (操作序列存储)
- Docker

## 核心功能说明

### 1. 教师端功能
- **会话管理**：创建、删除编程会话
- **代码编辑**：实时编辑代码，自动保存（3秒节流）+ 手动保存（Ctrl+S）
- **链接分享**：一键复制学生端链接，分享给学生
- **代码回放**：回放所有操作或指定学生的操作轨迹
- **行为分析**：查看学生输入频率热力图

### 2. 学生端功能
- **加入会话**：通过教师分享的链接或 ID 加入会话
- **协同编辑**：与教师实时协作编写代码
- **代码回放**：查看完整编程过程的回放，支持快进、快退和倍速播放
- **操作记录**：学生的所有操作（输入、删除）被自动记录用于行为分析

### 3. 代码回放
- **倍速播放**: 支持 0.5x, 1x, 1.5x, 2x 倍速
- **进度控制**: 可拖动进度条跳转到任意时间点
- **学生筛选**: 可按学生过滤回放和热力图

### 4. 学生行为分析
- **输入频率热力图**: 显示单位时间内的输入频率
- **活动统计**: 总输入次数、删除次数
- **学生概览**: 查看所有参与学生的活动数据

## 项目结构

```
.
├── backend/                       # 后端代码
│   ├── Dockerfile                 # 后端 Docker 配置
│   ├── package.json               # 后端依赖
│   ├── index.js                   # 服务器入口
│   ├── models/                    # 数据模型
│   │   ├── Session.js             # 会话模型
│   │   └── StudentActivity.js     # 学生活动模型
│   ├── routes/                    # API 路由
│   │   ├── sessions.js            # 会话路由
│   │   └── replay.js              # 回放路由
│   └── services/                  # 业务逻辑
│       └── socketHandler.js       # Socket.io 处理
├── frontend-teacher/              # 教师端前端
│   ├── Dockerfile                 # 教师端 Docker 配置
│   ├── nginx.conf                 # Nginx 配置
│   ├── package.json               # 教师端依赖
│   └── src/
│       ├── components/            # 共用组件
│       │   ├── CodeEditor.tsx     # 代码编辑器
│       │   └── ReplayController.tsx # 回放控制器
│       ├── pages/                 # 页面
│       │   ├── SessionListPage.tsx  # 会话管理页
│       │   ├── EditorPage.tsx       # 教师编辑页
│       │   └── ReplayPage.tsx       # 回放页
│       ├── hooks/                 # 自定义 Hooks
│       │   └── useCodeEditor.ts   # 编辑器 Hook
│       └── services/              # API / Socket 服务
│           ├── apiService.ts
│           └── socketService.ts
├── frontend-student/              # 学生端前端
│   ├── Dockerfile                 # 学生端 Docker 配置
│   ├── nginx.conf                 # Nginx 配置
│   ├── package.json               # 学生端依赖
│   └── src/
│       ├── components/            # 共用组件
│       │   ├── CodeEditor.tsx     # 代码编辑器
│       │   └── ReplayController.tsx # 回放控制器（快进/快退/倍速）
│       ├── pages/                 # 页面
│       │   ├── StudentHomePage.tsx   # 学生首页（输入链接）
│       │   ├── StudentEditorPage.tsx # 学生编辑页
│       │   └── StudentReplayPage.tsx # 学生回放页
│       ├── hooks/                 # 自定义 Hooks
│       │   └── useCodeEditor.ts   # 编辑器 Hook
│       └── services/              # API / Socket 服务
│           ├── apiService.ts
│           └── socketService.ts
├── docker-compose.yml             # Docker Compose 配置
├── .gitignore                     # Git 忽略文件
└── README.md                      # 项目文档
```

## API 接口

### 会话管理
- `POST /api/sessions` - 创建会话
- `GET /api/sessions/:sessionId` - 获取会话信息
- `GET /api/sessions/teacher/:teacherId` - 获取教师的所有会话
- `PUT /api/sessions/:sessionId/content` - 保存代码内容
- `DELETE /api/sessions/:sessionId` - 删除会话

### 回放功能
- `GET /api/replay/:sessionId/operations` - 获取操作序列
- `GET /api/replay/:sessionId/student/:studentId/activity` - 获取学生活动数据
- `GET /api/replay/:sessionId/students/overview` - 获取所有学生概览

## Socket.io 事件

### 客户端发送
- `join-session` - 加入会话
- `code-change` - 发送代码变更

### 服务器发送
- `session-state` - 会话状态
- `code-change` - 代码变更通知
- `user-joined` - 用户加入
- `user-left` - 用户离开

## 注意事项

1. **端口分配**: 教师端 8081，学生端 8082，后端 3000，MongoDB 27017
2. **端口冲突**: 确保以上端口未被占用
3. **跨平台**: 所有镜像支持 ARM64 和 AMD64 架构
4. **数据持久化**: MongoDB 数据存储在 Docker volume 中
5. **浏览器兼容性**: 建议使用 Chrome 或 Edge 浏览器
6. **教师和学生分离**: 教师端和学生端是独立的前端项目，通过不同端口访问

## 许可证

MIT License
