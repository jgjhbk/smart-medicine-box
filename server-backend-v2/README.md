# 小程序服务器后端 v2

该服务与现有 `api.py`、`mqtt_server_v3.py` 并行部署，默认只监听服务器本机 `127.0.0.1:5001`，不会直接替换现有服务。

主要能力：

- 微信 `code2Session` 登录和JWT认证
- 保存与原小程序兼容的 `userInfo`、`userStorage`
- 头像上传
- 设备绑定和控制
- MQTT硬件事件同步到小程序数据
- `eventId` 去重，防止重复打卡和扣库存

部署前运行 `schema.sql`，再运行 `prepare_env.py` 生成不进入Git的 `.env`。必须由管理员在服务器本地填写 `WECHAT_APP_SECRET`。

正式上线前必须使用Nginx配置HTTPS域名，不能让小程序直接请求公网IP或明文HTTP。

## AI 用药助手

在服务器 `/home/ubuntu/medicine-api-v2/.env` 中配置：

```env
DASHSCOPE_API_KEY=仅填写在服务器本地
QWEN_MODEL=qwen3.7-plus
DASHSCOPE_API_URL=https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions
```

保存后执行 `sudo systemctl restart medicine-api-v2`。API Key 不得写入小程序代码、Git 仓库或聊天记录。
