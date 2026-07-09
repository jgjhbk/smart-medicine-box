type HealthItem = {
  label: string;
  value: string;
  unit: string;
  updateDate: string;
  icon: string;
  key: string;
}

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
    const map: Record<string, { label: string; unit: string; icon: string }> = {
      blood: { label: "血压", unit: "毫米汞柱", icon: "🩸" },
      weight: { label: "体重", unit: "千克", icon: "⚖️" },
      heart: { label: "心率", unit: "次/分钟", icon: "❤️" },
      oxygen: { label: "血氧饱和度", unit: "%", icon: "🫁" },
      height: { label: "身高", unit: "厘米", icon: "📏" }
    }
    const target = map[key];
    if (target) {
      this.setData({
        label: target.label,
        unit: target.unit
      })
    }

    // 读取全部缓存，回填当前项旧数值
    let healthList = wx.getStorageSync("healthList") as HealthItem[];
    // 无缓存则使用首页默认全套数据
    if (!healthList || healthList.length !== 5) {
      healthList = [
        { label: "血压", value: "170/210", unit: "毫米汞柱", updateDate: "2024-10-10", icon: "🩸", key: "blood" },
        { label: "体重", value: "68", unit: "千克", updateDate: "2024-10-13", icon: "⚖️", key: "weight" },
        { label: "心率", value: "78", unit: "次/分钟", updateDate: "2024-10-13", icon: "❤️", key: "heart" },
        { label: "血氧饱和度", value: "96", unit: "%", updateDate: "2024-10-13", icon: "🫁", key: "oxygen" },
        { label: "身高", value: "172", unit: "厘米", updateDate: "2024-10-08", icon: "📏", key: "height" }
      ];
    }
    const curr = healthList.find(i => i.key === key);
    if (curr) {
      this.setData({ inputVal: curr.value })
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

    // 1. 读取完整5条健康数据，缺失则恢复默认全套
    let healthList = wx.getStorageSync("healthList") as HealthItem[];
    if (!healthList || healthList.length !== 5) {
      healthList = [
        { label: "血压", value: "170/210", unit: "毫米汞柱", updateDate: "2024-10-10", icon: "🩸", key: "blood" },
        { label: "体重", value: "68", unit: "千克", updateDate: "2024-10-13", icon: "⚖️", key: "weight" },
        { label: "心率", value: "78", unit: "次/分钟", updateDate: "2024-10-13", icon: "❤️", key: "heart" },
        { label: "血氧饱和度", value: "96", unit: "%", updateDate: "2024-10-13", icon: "🫁", key: "oxygen" },
        { label: "身高", value: "172", unit: "厘米", updateDate: "2024-10-08", icon: "📏", key: "height" }
      ];
    }

    // 2. 只替换当前修改的那一条，其他4条完全保留不变
    const iconMap: Record<string, string> = {
      blood: "🩸",
      weight: "⚖️",
      heart: "❤️",
      oxygen: "🫁",
      height: "📏"
    }
    const newItem: HealthItem = {
      label,
      value: inputVal.trim(),
      unit,
      updateDate: today,
      icon: iconMap[type],
      key: type
    }
    const index = healthList.findIndex(i => i.key === type);
    if (index > -1) {
      healthList[index] = newItem;
    }

    // 3. 存回完整5条数组，不会丢失其他数据
    wx.setStorageSync("healthList", healthList);
    wx.showToast({ title: "保存成功" });
    setTimeout(() => wx.navigateBack(), 1000);
  }
})