import wxCharts from "../../utils/wxcharts-min.js";
import { getAlertList } from "../../utils/alert-data";
import { getGuardHealthList, HealthItem } from "../../utils/health-data";

// 药品类型
type MedicineItem = {
  id: number;
  name: string;
  takeTime: string;
  dose: string;
  cycle: string;
  period: "morning" | "noon" | "night";
  finished: boolean;
};

// 健康指标类型
Page({
  data: {
    timeType: "week",
    takeTotal: 0,
    takeFinish: 0,
    takeRate: 0,
    dangerCount: 0,
    warnCount: 0,
    weekHeartData: [] as number[],
    monthHeartData: [] as number[],
    weekX: [] as string[],
    monthX: [] as string[],
    hasHeartData: false,
    chartWidth: 0,
    ringHeight: 0,
    lineHeight: 0,
    medList: [
      {id:6,name:"奥美拉唑胃药",takeTime:"07:30",dose:"1粒",cycle:"每日早饭前半小时",period:"morning",finished:false},
      {id:1,name:"硝苯地平降压片",takeTime:"08:00",dose:"1片",cycle:"每日早饭后",period:"morning",finished:false},
      {id:4,name:"二甲双胍缓释片",takeTime:"08:00",dose:"1片",cycle:"每日早餐后",period:"morning",finished:false},
      {id:8,name:"硫酸氨基葡萄糖胶囊",takeTime:"12:00",dose:"2粒",cycle:"每日午饭后",period:"noon",finished:false},
      {id:2,name:"复合维生素B",takeTime:"12:30",dose:"1粒",cycle:"每日午餐后",period:"noon",finished:false},
      {id:7,name:"甲钴胺营养神经片",takeTime:"18:00",dose:"1片",cycle:"每日晚餐后",period:"night",finished:false},
      {id:3,name:"碳酸钙D3钙片",takeTime:"20:00",dose:"2片",cycle:"每日睡前",period:"night",finished:false},
      {id:5,name:"阿托伐他汀降脂药",takeTime:"21:00",dose:"1粒",cycle:"每晚睡前服用",period:"night",finished:false}
    ] as MedicineItem[],
    healthList: [] as HealthItem[]
  },

  // 页面实例缓存图表对象
  ringChart: null as any,
  lineChart: null as any,
  chartTimer: null as any,

  // 读取本地打卡次数 + 计算完成率
  loadTakeCount() {
    const app = getApp<IAppOption>();
    const guardId = app.getCurrentGuardId();
    const storage = app.globalData.userStorage;
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = monday.getDay() || 7;
    monday.setDate(monday.getDate() - day + 1);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6, 23, 59, 59);
    const medicines = storage.medicineList.filter(item => item.guardId === guardId);
    const medicineIds = new Set(medicines.map(item => item.id));
    const records = (storage.takeRecordList || []).filter(record => {
      if (record.guardId !== guardId || !medicineIds.has(record.medId)) return false;
      const [year, month, date] = record.date.split("/").map(Number);
      const recordDate = new Date(year, month - 1, date);
      return recordDate >= monday && recordDate <= sunday;
    });

    // 完整自然周口径：逐日汇总所有药品在周一至周日的计划次数。
    let takeTotal = 0;
    for (let offset = 0; offset < 7; offset++) {
      const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + offset);
      const weekDay = date.getDay() === 0 ? 7 : date.getDay();
      medicines.forEach(medicine => {
        if (medicine.weekDays.includes(weekDay)) takeTotal++;
      });
    }
    const takeFinish = records.filter(item => item.status === "done").length;
    const rate = takeTotal ? Number((takeFinish / takeTotal * 100).toFixed(1)) : 0;
    this.setData({ takeTotal, takeFinish, takeRate: rate });
  },

  onLoad() {
    this.calculateChartSize();
  },

  // 切回看板自动刷新打卡次数
  onShow() {
    getApp<IAppOption>().refreshLoginState();
    this.countAlert();
    this.loadTakeCount();
    this.loadHealthData();
    this.scheduleCharts();
  },

  onHide() {
    if (this.chartTimer) clearTimeout(this.chartTimer);
  },

  onUnload() {
    if (this.chartTimer) clearTimeout(this.chartTimer);
  },

  loadHealthData() {
    const app = getApp<IAppOption>();
    const guardId = app.getCurrentGuardId();
    const healthList = getGuardHealthList(app.globalData.userStorage.healthList || [], guardId);
    const heart = healthList.find(item => item.key === "heart" && item.value !== "--");
    const heartValue = heart ? Number(heart.value) : NaN;
    const hasHeartData = Number.isFinite(heartValue);
    this.setData({
      healthList,
      hasHeartData,
      weekHeartData: hasHeartData ? [heartValue] : [],
      monthHeartData: hasHeartData ? [heartValue] : [],
      weekX: hasHeartData ? ["最近"] : [],
      monthX: hasHeartData ? ["最近"] : []
    });
  },

  scheduleCharts() {
    if (this.chartTimer) clearTimeout(this.chartTimer);
    wx.nextTick(() => {
      this.chartTimer = setTimeout(() => {
        this.drawRing();
        if (this.data.hasHeartData) this.drawLine();
      }, 120);
    });
  },

  // ===== 计算图表尺寸 =====
  calculateChartSize() {
    const sys = wx.getSystemInfoSync();
    const screenWidth = sys.windowWidth;

    const pagePadding = (24 * 2 / 750) * screenWidth;
    const cardPadding = (30 * 2 / 750) * screenWidth;
    const chartWidth = screenWidth - pagePadding - cardPadding - 10;

    this.setData({
      chartWidth: Math.floor(chartWidth),
      ringHeight: Math.floor(chartWidth * 0.75),
      lineHeight: Math.floor(chartWidth * 0.55)
    });

    console.log('📐 图表尺寸:', {
      screenWidth,
      chartWidth: Math.floor(chartWidth),
      ringHeight: Math.floor(chartWidth * 0.75),
      lineHeight: Math.floor(chartWidth * 0.55)
    });
  },

  countAlert() {
    const list = getAlertList().filter(i => !i.read);
    const danger = list.filter(i => i.level === "danger").length;
    const warn = list.filter(i => i.level === "warn").length;
    this.setData({ dangerCount: danger, warnCount: warn });
  },

  switchTimeTab(e: any) {
    const type = e.currentTarget.dataset.type;
    this.setData({ timeType: type }, () => {
      setTimeout(() => {
        this.drawLine();
      }, 200);
    });
  },

  goHealthEdit(e: any) {
    const key = e.currentTarget.dataset.key;
    wx.navigateTo({
      url: `/pages/health-edit/health-edit?type=${key}`
    })
  },

  // ===== 环形图（完全重绘方式） =====
  drawRing() {
    try {
      this.ringChart = null;

      const { chartWidth, ringHeight, takeFinish, takeTotal } = this.data;

      const width = chartWidth || 320;
      const height = Math.max(ringHeight, 240);

      const finish = Math.max(takeFinish, 0);
      const miss = Math.max(takeTotal - finish, 0);

      const ctx = wx.createCanvasContext('ringCanvas');

      this.ringChart = new (wxCharts as any)({
        canvasId: 'ringCanvas',
        ctx: ctx,
        type: 'ring',
        series: [
          { name: '已完成服药', data: finish },
          { name: '漏服', data: miss }
        ],
        ringWidth: 24,
        colors: ['#07c160', '#f53f3f'],
        width: width,
        height: height,
        extra: {
          ring: {
            background: '#eee',
            padding: 20
          }
        },
        animation: true,
        delay: 100
      });

      console.log('✅ 环形图绘制完成', `尺寸: ${width}x${height}`);
    } catch (e) {
      console.error('❌ 环形图绘制异常:', e);
    }
  },

  // ===== 折线图（完全重绘方式） =====
  drawLine() {
    try {
      if (!this.data.hasHeartData) return;
      this.lineChart = null;

      const { timeType, chartWidth, lineHeight, weekHeartData, monthHeartData, weekX, monthX } = this.data;

      const isWeek = timeType === 'week';
      const data = isWeek ? weekHeartData : monthHeartData;
      const xAxis = isWeek ? weekX : monthX;

      const width = chartWidth || 320;
      const height = Math.max(lineHeight, 200);

      const ctx = wx.createCanvasContext('lineCanvas');

      this.lineChart = new (wxCharts as any)({
        canvasId: 'lineCanvas',
        ctx: ctx,
        type: 'line',
        categories: xAxis,
        series: [
          {
            name: '心率(bpm)',
            data: data,
            color: '#3677ff'
          }
        ],
        width: width,
        height: height,
        yAxis: {
          min: 60,
          max: 110
        },
        xAxis: {
          labelCount: isWeek ? 7 : 7
        },
        animation: true,
        delay: 100
      });

      console.log('✅ 折线图绘制完成', `尺寸: ${width}x${height}`);
    } catch (e) {
      console.error('❌ 折线图绘制异常:', e);
    }
  },

  goMedicine() {
    wx.switchTab({ url: '/pages/medicine/medicine' });
  },

  goMine() {
    wx.switchTab({ url: '/pages/mine/mine' });
  }
})
