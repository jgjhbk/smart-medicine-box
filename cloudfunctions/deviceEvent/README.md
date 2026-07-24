# 设备事件接入

需要创建数据库集合 `devices`、`device_events`，并为云函数设置环境变量 `DEVICE_WEBHOOK_SECRET`。

`devices` 示例：

```json
{
  "deviceId": "med-device-001",
  "openid": "目标微信用户OPENID",
  "guardId": 1783849493468,
  "enabled": true,
  "slots": [{ "slotIndex": 2, "medicineId": 1 }]
}
```

EMQX/Python转发请求应携带请求头 `x-device-secret`，其值与环境变量一致。请求体可以直接使用设备消息，也可以使用 `{ "topic": "...", "payload": "设备消息JSON" }`。

支持事件：`pill_taken`、`health_record_upload`、`ocr_text_upload`。所有事件进入 `device_events`；取药与健康事件还会同步更新现有 `user_data`。
