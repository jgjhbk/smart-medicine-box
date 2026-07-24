# 设备控制

设置云函数环境变量：

- `MQTT_URL=mqtt://81.71.46.10:1883`
- `MQTT_USERNAME=项目专用账号`
- `MQTT_PASSWORD=项目专用密码`

不要把账号密码写入源码。调用者必须已经登录，且 `devices` 集合中的设备必须绑定当前用户的 OpenID。
