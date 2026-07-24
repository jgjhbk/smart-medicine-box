import { getGuardHealthList, getHealthDefinition, HealthItem, HealthKey } from "../../utils/health-data";

Page({
  data: {
    type: "",
    label: "",
    unit: "",
    inputVal: "",
    today: ""
  },

  onLoad(options: any) {
    const key = options.type;
    this.setData({ type: key });
    // 获取今日日期
    const now = new Date();
    const today = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
    this.setData({ today });

    // 指标名称、单位、图标映射
    const target = getHealthDefinition(key);
    if (target) {
      this.setData({
        label: target.label,
        unit: target.unit
      })
    }

    const app = getApp();
    const guardId = app.getCurrentGuardId();
    if (!guardId) {
      wx.showToast({ title: "请先选择监护对象", icon: "none" });
      return;
    }
    const healthList = getGuardHealthList(app.globalData.userStorage.healthList || [], guardId);
    const curr = healthList.find(item => item.key === key);
    if (curr && curr.value !== "--") {
      this.setData({ inputVal: curr.value });
    }
  },

  onInputChange(e: any) {
    this.setData({ inputVal: e.detail.value })
  },

  saveHealthData() {
    const { type, label, unit, inputVal, today } = this.data;
    if (!inputVal.trim()) {
      wx.showToast({ title: "数值不能为空", icon: "none" });
      return;
    }

    const app = getApp();
    const guardId = app.getCurrentGuardId();
    if (!guardId) return wx.showToast({ title: "请先选择监护对象", icon: "none" });
    const definition = getHealthDefinition(type);
    if (!definition) return wx.showToast({ title: "指标类型无效", icon: "none" });
    const healthList = (app.globalData.userStorage.healthList || []) as HealthItem[];
    const newItem: HealthItem = {
      guardId,
      label,
      value: inputVal.trim(),
      unit,
      updateDate: today,
      icon: definition.icon,
      key: type as HealthKey
    }
    // 同一指标每天保留一个数据点：当天重复录入覆盖当天值，跨日期则追加历史。
    const index = healthList.findIndex(i =>
      i.guardId === guardId && i.key === type && i.updateDate === today
    );
    if (index > -1) {
      healthList[index] = newItem;
    } else {
      healthList.push(newItem);
    }
    app.globalData.userStorage.healthList = healthList;
    app.saveUserData();
    wx.showToast({ title: "保存成功" });
    setTimeout(() => wx.navigateBack(), 1000);
  }
})
