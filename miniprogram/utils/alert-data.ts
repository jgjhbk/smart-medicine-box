export type AlertItem = {
  id: number;
  text: string;
  level: "danger" | "warn";
  read: boolean;
  createDay: number; // 生成当天0点时间戳，区分今天/昨天
};

const ALERT_CACHE_KEY = "miss_alert_cache";

// 获取当日0点时间戳
function getDayZero(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
// 获取今天0点
function getTodayZero() {
  return getDayZero(new Date());
}
// 获取昨天0点
function getYesterdayZero() {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return getDayZero(yesterday);
}

// "HH:mm" 转当日总分钟数
function timeToMinute(timeStr: string) {
  const [hour, minute] = timeStr.split(":").map(Number);
  return hour * 60 + minute;
}
// 当前时分总分钟
function getNowMinute() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

// 匹配星期：Date.getDay() 0周日 → [7,1,2,3,4,5,6]
function isTodayTake(weekArr: number[]) {
  const dayNumMap = [7, 1, 2, 3, 4, 5, 6];
  const todayIndex = new Date().getDay();
  const targetWeek = dayNumMap[todayIndex];
  return weekArr.includes(targetWeek);
}

// 每日重置打卡状态：归档昨日记录，和预警完全隔离
function resetDailyFinished() {
  const app = getApp();
  const storage = app.globalData.userStorage;
  const todayStr = new Date().toLocaleDateString();
  const lastResetDay = wx.getStorageSync("last_reset_day") || "";

  if (todayStr === lastResetDay) return;

  // 归档昨日服药记录存入takeRecordList（日历不受预警影响）
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const yesterdayDate = `${yesterday.getFullYear()}/${yesterday.getMonth() + 1}/${yesterday.getDate()}`;
  const nowMin = getNowMinute();

  storage.medicineList.forEach(med => {
    if (!isTodayTake(med.weekDays)) return;
    const existRecord = storage.takeRecordList.find(
      r => r.date === yesterdayDate && r.medId === med.id
    );
    if (existRecord) return;

    let status: "done" | "miss";
    let finishTime: string | undefined;
    if (med.finished) {
      status = "done";
      finishTime = new Date().toLocaleString();
    } else if (timeToMinute(med.takeTime) < nowMin) {
      status = "miss";
      finishTime = undefined;
    } else {
      return;
    }

    const archiveItem = {
      recordId: Date.now() + Math.floor(Math.random() * 1000),
      guardId: med.guardId,
      medId: med.id,
      date: yesterdayDate,
      planTime: med.takeTime,
      finishTime,
      status,
      name: med.name,
      dose: med.dose
    };
    storage.takeRecordList.push(archiveItem);
  });

  // 重置今日所有药品为未打卡
  storage.medicineList.forEach(med => {
    med.finished = false;
  });

  app.globalData.userStorage = storage;
  wx.setStorageSync("userStorage", storage);
  wx.setStorageSync("last_reset_day", todayStr);
}

// 清理规则：1.只保留今日预警 2.过滤已完成服药药品对应的预警
function cleanOldMissAlert(list: AlertItem[], medicineList: any[]) {
  const todayZero = getTodayZero();
  return list.filter(item => {
    // 静态预警1、3永久保留
    if ([1, 3].includes(item.id)) return true;
    // 只保留今日生成预警
    if (item.createDay !== todayZero) return false;
    // 提取预警内药品名称，匹配medicineList，已打卡则过滤掉这条预警
    const matchMed = medicineList.find(med => item.text.includes(med.name) && med.finished === true);
    // 如果找到已打卡药品，这条预警直接移除
    return !matchMed;
  });
}

// 更新预警等级（现在只有今日预警，只会是warn橙色）
function updateMissAlertLevel(missList: AlertItem[]): AlertItem[] {
  const todayZero = getTodayZero();
  return missList.map(item => {
    if ([1, 3].includes(item.id)) return item;
    return { ...item, level: "warn" };
  });
}

// 生成今日漏服预警
function createMissAlert(): AlertItem[] {
  const app = getApp();
  const userStorage = app.globalData.userStorage;
  const currentGuardId = userStorage.currentGuardId ?? 0;
  const allMedicine = userStorage.medicineList ?? [];
  let missAlertList: AlertItem[] = wx.getStorageSync(ALERT_CACHE_KEY) || [];
  const nowMin = getNowMinute();
  const todayZero = getTodayZero();

  // 传入药品列表，自动过滤已打卡药品的预警
  missAlertList = cleanOldMissAlert(missAlertList, allMedicine);

  allMedicine.forEach(med => {
    if (
      med.guardId !== currentGuardId
      || med.finished === true // 已打卡直接跳过，不生成预警
      || !isTodayTake(med.weekDays)
      || timeToMinute(med.takeTime) > nowMin
    ) return;

    const exist = missAlertList.find(
      item => !([1, 3].includes(item.id))
        && item.text.includes(med.name)
        && item.createDay === todayZero
    );
    if (exist) return;

    const newMiss: AlertItem = {
      id: Date.now(),
      text: `今日${med.takeTime}【${med.name}】已过服药时间，尚未打卡，存在漏服风险`,
      level: "warn",
      read: false,
      createDay: todayZero
    };
    missAlertList.push(newMiss);
  });

  missAlertList = updateMissAlertLevel(missAlertList);
  wx.setStorageSync(ALERT_CACHE_KEY, missAlertList);
  return missAlertList;
}

// 导出获取预警列表
export function getAlertList(): AlertItem[] {
  resetDailyFinished();
  // 移除id=2假昨日漏服预警
  const staticAlert: AlertItem[] = [
    {
      id: 1,
      text: "硝苯地平降压片距离过期不足7天，请尽快备药",
      level: "danger",
      read: false,
      createDay: 0
    },
    {
      id: 3,
      text: "碳酸钙D3钙片库存仅剩3天用量",
      level: "warn",
      read: false,
      createDay: 0
    }
  ];
  const missAlert = createMissAlert();
  return [...staticAlert, ...missAlert];
}

// 【新增工具函数】服药打卡后手动删除对应药品预警（推荐打卡按钮调用）
export function removeMedAlert(medName: string) {
  let missAlertList: AlertItem[] = wx.getStorageSync(ALERT_CACHE_KEY) || [];
  const todayZero = getTodayZero();
  // 删除今日该药品的预警
  missAlertList = missAlertList.filter(item => {
    if ([1, 3].includes(item.id)) return true;
    return !(item.text.includes(medName) && item.createDay === todayZero);
  });
  wx.setStorageSync(ALERT_CACHE_KEY, missAlertList);
}