#!/bin/bash

# 启动脚本（本地开发用）
echo "🚀 启动代码协作教育平台..."

# 检查 MongoDB 是否运行
if ! pgrep -x "mongod" > /dev/null; then
    echo "⚠️  警告: MongoDB 似乎未运行，请确保 MongoDB 已启动"
fi

# 安装后端依赖
if [ ! -d "backend/node_modules" ]; then
    echo "📦 安装后端依赖..."
    cd backend && npm install && cd ..
fi

# 安装教师端依赖
if [ ! -d "frontend-teacher/node_modules" ]; then
    echo "📦 安装教师端依赖..."
    cd frontend-teacher && npm install && cd ..
fi

# 安装学生端依赖
if [ ! -d "frontend-student/node_modules" ]; then
    echo "📦 安装学生端依赖..."
    cd frontend-student && npm install && cd ..
fi

# 启动三个服务
echo "✅ 启动后端服务..."
cd backend && node index.js &
BACKEND_PID=$!

echo "✅ 启动教师端（端口 5173）..."
cd frontend-teacher && npm run dev &
TEACHER_PID=$!

echo "✅ 启动学生端（端口 5174）..."
cd frontend-student && npm run dev &
STUDENT_PID=$!

echo ""
echo "🌐 教师端: http://localhost:5173"
echo "🌐 学生端: http://localhost:5174"
echo "🌐 后端 API: http://localhost:3000"
echo ""
echo "按 Ctrl+C 停止所有服务"

# 等待任意子进程退出
wait $BACKEND_PID $TEACHER_PID $STUDENT_PID
