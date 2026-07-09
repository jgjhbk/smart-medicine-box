type RecordItem = {
  name: string;
  time: string;
};

type MedicineItem = {
  id: number;
  name: string;
  takeTime: string;
  dose: string;
  cycle: string;
  period: "morning" | "noon" | "night";
  finished: boolean;
};

Page({
  data: {
    medicineList: [] as MedicineItem[],
    recordList: [] as RecordItem[],
    renderList: [] as MedicineItem[]
  },

  onLoad() {
    this.loadMedicineData();
    // 新增：页面加载读取打卡记录缓存
    this.loadRecordData();
  },

  // 切回页面刷新药品列表 + 打卡记录
  onShow() {
    this.loadMedicineData();
    this.loadRecordData();
  },

  // 读取缓存药品
  loadMedicineData() {
    let list = wx.getStorageSync("medicineList") || [];
    if (!list || list.length === 0) {
      list = [
        { id: 6, name: "奥美拉唑胃药", takeTime: "07:30", dose: "1粒", cycle: "每日早饭前半小时", period: "morning", finished: false },
        { id: 1, name: "硝苯地平降压片", takeTime: "08:00", dose: "1片", cycle: "每日早饭后", period: "morning", finished: false },
        { id: 4, name: "二甲双胍缓释片", takeTime: "08:00", dose: "1片", cycle: "每日早餐后", period: "morning", finished: false },
        { id: 8, name: "硫酸氨基葡萄糖胶囊", takeTime: "12:00", dose: "2粒", cycle: "每日午饭后", period: "noon", finished: false },
        { id: 2, name: "复合维生素B", takeTime: "12:30", dose: "1粒", cycle: "每日午餐后", period: "noon", finished: false },
        { id: 7, name: "甲钴胺营养神经片", takeTime: "18:00", dose: "1片", cycle: "每日晚餐后", period: "night", finished: false },
        { id: 3, name: "碳酸钙D3钙片", takeTime: "20:00", dose: "2片", cycle: "每日睡前", period: "night", finished: false },
        { id: 5, name: "阿托伐他汀降脂药", takeTime: "21:00", dose: "1粒", cycle: "每晚睡前服用", period: "night", finished: false }
      ];
      wx.setStorageSync("medicineList", list);
    }
    this.setData({ medicineList: list }, () => {
      this.sortList();
    });
  },

  // 新增：读取本地打卡记录缓存
  loadRecordData() {
    const recordArr = wx.getStorageSync("takeRecordList") || [];
    this.setData({ recordList: recordArr });
  },

  sortList() {
    const arr = [...this.data.medicineList];
    arr.sort((a, b) => Number(a.finished) - Number(b.finished));
    this.setData({ renderList: arr });
  },

  takeMedicine(e: any) {
    const targetId = Number(e.currentTarget.dataset.id);
    const list = this.data.medicineList;
    const targetItem = list.find(item => item.id === targetId);
    if (!targetItem || targetItem.finished) return;

    targetItem.finished = true;
    const record: RecordItem = {
      name: targetItem.name,
      time: new Date().toLocaleString()
    };

    const newMedicineList = [...list];
    // 打卡修改状态，同步更新全局药品缓存
    wx.setStorageSync("medicineList", newMedicineList);

    // ========== 关键修复：打卡记录存入本地缓存 ==========
    const newRecordList = [record, ...this.data.recordList];
    wx.setStorageSync("takeRecordList", newRecordList);
    // ==================================================

    const renderArr = [...newMedicineList].sort((a, b) => Number(a.finished) - Number(b.finished));

    let countData = wx.getStorageSync("takeCount");
    if (!countData) {
      countData = { total: 28, finish: 24 };
    }
    countData.total += 1;
    countData.finish += 1;
    wx.setStorageSync("takeCount", countData);

    this.setData({
      medicineList: newMedicineList,
      recordList: newRecordList,
      renderList: renderArr
    });
  }
})