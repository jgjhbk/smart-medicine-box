# 💊 智能药箱小程序

本项目是一套面向老人及其家庭成员的智能用药管理微信小程序，并可与十药槽智能药箱硬件协同工作。系统提供用药计划、服药打卡、库存与有效期预警、健康指标、家庭监护、订阅消息和 AI 用药助手等功能。

## ✨ 主要功能

- 📋 药品与用药计划管理
- ✅ 手动打卡及药箱取药自动打卡
- 📅 日历形式查询历史服药记录
- ⚠️ 漏服、库存不足和药品过期预警
- ❤️ 心率、血压、血糖等健康指标管理
- 📦 智能药箱绑定及十个药槽配置
- 👨‍👩‍👧 家庭成员邀请与监护数据共享
- 🔔 微信订阅消息提醒
- 🤖 AI 用药信息问答
- ☁️ MQTT 硬件事件与服务端数据同步

## 🛠️ 技术栈

- 微信原生小程序
- TypeScript、WXML、SCSS
- ECharts
- Python Flask
- MySQL
- MQTT / EMQX

## 📁 项目结构

```text
smart-medicine-box/
├─ miniprogram/          小程序前端
├─ cloudfunctions/       微信云函数
├─ server-backend-v2/    Flask 服务端、数据库及 MQTT 桥接
├─ docs/                 项目说明文档
├─ typings/              TypeScript 类型定义
├─ package.json
└─ project.config.json
```

## 🚀 本地运行

### 1️⃣ 克隆项目

```bash
git clone https://github.com/jgjhbk/smart-medicine-box.git
cd smart-medicine-box
npm install
```

### 2️⃣ 导入微信开发者工具

1. 下载并打开微信开发者工具。
2. 选择“导入项目”，目录选择本项目根目录。
3. 没有原小程序开发权限时，请在 `project.config.json` 中换成自己的 AppID。
4. 在开发者工具中选择“工具 → 构建 npm”。
5. 点击“编译”即可预览。

> 💡 本项目是微信原生小程序，不使用 `npm run dev:weapp` 或 `npm run build:weapp`。

## ☁️ 服务端配置

小程序接口地址位于：

```text
miniprogram/config/api.ts
```

服务端代码位于 `server-backend-v2/`。部署时需要自行配置 MySQL、微信登录参数、MQTT 和 AI 模型密钥。环境变量必须只保存在服务器 `.env` 中，禁止提交到 Git。

> 📢 正式发布前，应为服务端配置已备案的 HTTPS 域名，并在微信公众平台设置 request 合法域名。

## 🔐 安全说明

以下内容不会提交到仓库：

- `project.private.config.json`
- `.env` 环境变量
- PEM、KEY 私钥
- `node_modules`
- 本地设计文档

> 🚨 请勿在前端代码中保存 AppSecret、数据库密码、MQTT 密码或 AI API Key。

## 👥 使用说明

普通用户无需克隆代码。测试阶段可由管理员添加为体验成员并使用体验版；正式发布后可直接通过微信搜索或小程序码进入。

## 📄 License

本项目用于智能药箱作品开发与学习交流。
