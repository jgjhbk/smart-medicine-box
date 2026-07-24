import { syncDailyMedicineRecords } from "../../utils/alert-data";

type RecordItem = {
  recordId: number;
  guardId: number;
  medId: number;
  date: string;
  planTime: string;
  finishTime?: string;
  status: "done" | "miss" | "pending";
  name: string;
  dose: string;
  usageText: string;
};

function formatUsage(dose: string, medicine?: MedicineData) {
  const dosageForm = medicine?.dosageForm || "";
  const administrationRoute = medicine?.administrationRoute || "";
  const numericDose = dose.match(/\d+(?:\.\d+)?/)?.[0] || dose;
  const quantity = dosageForm ? `${numericDose}${dosageForm}` : dose;
  return [quantity, administrationRoute].filter(Boolean).join(" ");
}

Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    selectDate: "",
    calendarList: [] as Array<{
      day: number;
      date: string;
      dotType: "" | "done" | "miss" | "pending";
      select: boolean;
    }>,
    allRecord: [] as Array<RecordItem>,
    dayRecordList: [] as Array<RecordItem>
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
    }, () => {
      this.refreshRecords();
    });
  },

  onShow() {
    this.refreshRecords();
  },

  // 读取当前监护所有打卡/漏服历史记录
  refreshRecords() {
    syncDailyMedicineRecords();
    const storage = getApp<IAppOption>().globalData.userStorage;
    const gid = storage.currentGuardId;
    const list: RecordItem[] = storage.takeRecordList
      .filter(r => r.guardId === gid)
      .map(record => {
        const medicine = storage.medicineList.find(item => item.id === record.medId);
        return {
          ...record,
          usageText: formatUsage(record.dose, medicine)
        };
      });
    this.setData({ allRecord: list }, () => {
      this.renderCalendar();
      this.renderDayTimeline();
    });
  },

  buildDayRecords(date: string): RecordItem[] {
    const dayList: RecordItem[] = this.data.allRecord.filter(record => record.date === date);
    const now = new Date();
    const today = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;
    if (date !== today) return dayList;

    const app = getApp<IAppOption>();
    app.getCurrentMedicineList().forEach(medicine => {
      const exists = dayList.some(record => record.medId === medicine.id);
      if (!exists) {
        dayList.push({
          recordId: -medicine.id,
          guardId: medicine.guardId,
          medId: medicine.id,
          date,
          planTime: medicine.takeTime,
          status: "pending",
          name: medicine.name,
          dose: medicine.dose,
          usageText: formatUsage(medicine.dose, medicine)
        });
      }
    });
    return dayList;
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
    const { currentYear, currentMonth, selectDate } = this.data;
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
      const dayRecords = this.buildDayRecords(dateStr);
      let dotType: "" | "done" | "miss" | "pending" = "";
      if (dayRecords.length > 0) {
        if (dayRecords.some(item => item.status === "miss")) dotType = "miss";
        else if (dayRecords.some(item => item.status === "pending")) dotType = "pending";
        else dotType = "done";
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
    const { selectDate } = this.data;
    const dayList = this.buildDayRecords(selectDate);
    // 按服药时间从小到大排序
    dayList.sort((a, b) => {
      const [h1, m1] = a.planTime.split(":").map(Number);
      const [h2, m2] = b.planTime.split(":").map(Number);
      return (h1 * 60 + m1) - (h2 * 60 + m2);
    });
    this.setData({ dayRecordList: dayList });
  }
})
