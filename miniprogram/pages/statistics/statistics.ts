type RecordItem = {
  recordId: number;
  guardId: number;
  medId: number;
  date: string;
  planTime: string;
  finishTime?: string;
  status: "done" | "miss";
  name: string;
  dose: string;
};

Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    selectDate: "",
    calendarList: Array<{
      day: number;
      date: string;
      dotType: "" | "done" | "miss";
      select: boolean;
    }>,
    allRecord: Array<RecordItem>,
    dayRecordList: Array<RecordItem>
  },

  onLoad() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const todayStr = `${y}/${m}/${d}`;
    this.setData({
      currentYear: y,
      currentMonth: m,
      selectDate: todayStr
    });
    this.loadAllRecords();
    this.renderCalendar();
    this.renderDayTimeline();
  },

  onShow() {
    this.loadAllRecords();
    this.renderCalendar();
    this.renderDayTimeline();
  },

  // 读取当前监护所有打卡/漏服历史记录
  loadAllRecords() {
    const storage = getApp().globalData.userStorage;
    const gid = storage.currentGuardId;
    const list = storage.takeRecordList.filter(r => r.guardId === gid);
    this.setData({ allRecord: list });
  },

  // 切换上月
  prevMonth() {
    let { currentYear, currentMonth } = this.data;
    currentMonth--;
    if (currentMonth < 1) {
      currentMonth = 12;
      currentYear--;
    }
    this.setData({ currentYear, currentMonth, selectDate: "" });
    this.renderCalendar();
    this.setData({ dayRecordList: [] });
  },

  // 切换下月
  nextMonth() {
    let { currentYear, currentMonth } = this.data;
    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }
    this.setData({ currentYear, currentMonth, selectDate: "" });
    this.renderCalendar();
    this.setData({ dayRecordList: [] });
  },

  // 渲染当月日历格子 + 每日状态圆点
  renderCalendar() {
    const { currentYear, currentMonth, allRecord, selectDate } = this.data;
    const firstDay = new Date(currentYear, currentMonth - 1, 1);
    const lastDay = new Date(currentYear, currentMonth, 0);
    const totalDays = lastDay.getDate();
    const startWeek = firstDay.getDay();

    const calendar: typeof this.data.calendarList = [];
    // 前置空白格子
    for (let i = 0; i < startWeek; i++) {
      calendar.push({ day: 0, date: "", dotType: "", select: false });
    }
    // 填充当月日期
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${currentYear}/${currentMonth}/${d}`;
      const dayRecords = allRecord.filter(r => r.date === dateStr);
      let dotType: "" | "done" | "miss" = "";
      if (dayRecords.length > 0) {
        // 存在漏服标黄色圆点，全部完成标绿色
        dotType = dayRecords.some(i => i.status === "miss") ? "miss" : "done";
      }
      calendar.push({
        day: d,
        date: dateStr,
        dotType,
        select: dateStr === selectDate
      });
    }
    this.setData({ calendarList: calendar });
  },

  // 点击日期，加载当日服药时间轴
  selectDay(e: any) {
    const date = e.currentTarget.dataset.date;
    if (!date) return;
    this.setData({ selectDate: date });
    this.renderCalendar();
    this.renderDayTimeline();
  },

  // 渲染选中日期的服药时间轴
  renderDayTimeline() {
    const { selectDate, allRecord } = this.data;
    const dayList = allRecord.filter(r => r.date === selectDate);
    // 按服药时间从小到大排序
    dayList.sort((a, b) => {
      const [h1, m1] = a.planTime.split(":").map(Number);
      const [h2, m2] = b.planTime.split(":").map(Number);
      return (h1 * 60 + m1) - (h2 * 60 + m2);
    });
    this.setData({ dayRecordList: dayList });
  }
})