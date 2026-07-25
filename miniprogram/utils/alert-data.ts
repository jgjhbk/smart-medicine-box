export type AlertItem = {
  id: number;
  text: string;
  level: "danger" | "warn";
  category: "expiry" | "stock" | "miss" | "device";
  medicineId?: number;
  read: boolean;
  createDay: number; // 生成当天0点时间戳，区分今天/昨天
};

function getUserCacheKey(suffix: string, appInstance?: IAppOption) {
  const app = appInstance || getApp<IAppOption>();
  const openid = app && app.globalData.userInfo.openid || "guest";
  return `${suffix}_${openid}`;
}

function getTodayReadCacheKey() {
  return getUserCacheKey(`read_alert_ids_${getTodayZero()}`);
}

function applyReadState(list: AlertItem[]): AlertItem[] {
  const readIds: number[] = wx.getStorageSync(getTodayReadCacheKey()) || [];
  return list.map(item => ({ ...item, read: readIds.includes(item.id) }));
}

// 获取当日0点时间戳
function getDayZero(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
// 获取今天0点
function getTodayZero() {
  return getDayZero(new Date());
}
// 获取昨天0点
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
function isDateTake(weekArr: number[], date: Date) {
  const dayNumMap = [7, 1, 2, 3, 4, 5, 6];
  const targetWeek = dayNumMap[date.getDay()];
  return weekArr.includes(targetWeek);
}

// 每日重置打卡状态：归档昨日记录，和预警完全隔离
export function syncDailyMedicineRecords(appInstance?: IAppOption) {
  const app = appInstance || getApp<IAppOption>();
  if (!app || !app.globalData) return;
  const storage = app.globalData.userStorage;
  const now = new Date();
  const todayStr = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;
  const resetKey = getUserCacheKey("last_reset_day", app);
  const lastResetDay = wx.getStorageSync(resetKey) || "";

  if (todayStr === lastResetDay) return;
  if (!lastResetDay) {
    wx.setStorageSync(resetKey, todayStr);
    return;
  }

  // 从上次打开日期补齐到昨天，避免多日未打开时漏掉中间记录。
  const [lastYear, lastMonth, lastDate] = String(lastResetDay).split("/").map(Number);
  const cursor = new Date(lastYear, lastMonth - 1, lastDate);
  const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let offset = 0;
  while (cursor < todayZero && offset < 366) {
    const archiveDate = `${cursor.getFullYear()}/${cursor.getMonth() + 1}/${cursor.getDate()}`;
    storage.medicineList.forEach(med => {
      if (!isDateTake(med.weekDays, cursor)) return;
      const existRecord = storage.takeRecordList.find(
        r => r.date === archiveDate && r.medId === med.id
      );
      if (existRecord) return;
      storage.takeRecordList.push({
        recordId: Date.now() + offset * 10000 + Math.floor(Math.random() * 1000),
        guardId: med.guardId,
        medId: med.id,
        date: archiveDate,
        planTime: med.takeTime,
        finishTime: undefined,
        status: "miss" as const,
        name: med.name,
        dose: med.dose
      });
    });
    cursor.setDate(cursor.getDate() + 1);
    offset++;
  }

  // 重置今日所有药品为未打卡
  storage.medicineList.forEach(med => {
    med.finished = false;
  });

  app.globalData.userStorage = storage;
  app.saveUserData();
  wx.setStorageSync(resetKey, todayStr);
}

// 清理规则：1.只保留今日预警 2.过滤已完成服药药品对应的预警
function cleanOldMissAlert(list: AlertItem[], medicineList: any[]) {
  const todayZero = getTodayZero();
  return list.filter(item => {
    // 只保留今日生成预警
    if (item.createDay !== todayZero) return false;
    // 清理旧版本按药名生成的缓存，随后按药品ID重新生成，避免同名药互相影响。
    if (item.medicineId === undefined) return false;
    const existingMedicine = medicineList.find(med => med.id === item.medicineId);
    if (!existingMedicine) return false;
    const matchMed = medicineList.find(
      med => med.id === item.medicineId && med.finished === true
    );
    // 如果找到已打卡药品，这条预警直接移除
    return !matchMed;
  });
}

// 更新预警等级（现在只有今日预警，只会是warn橙色）
function updateMissAlertLevel(missList: AlertItem[]): AlertItem[] {
  return missList.map(item => {
    return { ...item, level: "warn", category: item.category || "miss" };
  });
}

// 生成今日漏服预警
function createMissAlert(): AlertItem[] {
  const app = getApp<IAppOption>();
  const userStorage = app.globalData.userStorage;
  const currentGuardId = userStorage.currentGuardId ?? 0;
  const allMedicine = userStorage.medicineList ?? [];
  const cacheKey = getUserCacheKey("miss_alert_cache");
  let missAlertList: AlertItem[] = wx.getStorageSync(cacheKey) || [];
  const nowMin = getNowMinute();
  const todayZero = getTodayZero();

  // 传入药品列表，自动过滤已打卡药品的预警
  missAlertList = cleanOldMissAlert(missAlertList, allMedicine);

  allMedicine.forEach(med => {
    if (
      med.guardId !== currentGuardId
      || med.finished === true // 已打卡直接跳过，不生成预警
      || !isDateTake(med.weekDays, new Date())
      || timeToMinute(med.takeTime) > nowMin
    ) return;

    const exist = missAlertList.find(
      item => item.medicineId === med.id
        && item.createDay === todayZero
    );
    if (exist) return;

    const newMiss: AlertItem = {
      id: todayZero + med.id,
      text: `今日${med.takeTime}【${med.name}】已过服药时间，尚未打卡，存在漏服风险`,
      level: "warn",
      category: "miss",
      medicineId: med.id,
      read: false,
      createDay: todayZero
    };
    missAlertList.push(newMiss);
  });

  missAlertList = updateMissAlertLevel(missAlertList);
  wx.setStorageSync(cacheKey, missAlertList);
  return missAlertList;
}

function createMedicineAlerts(): AlertItem[] {
  const app = getApp<IAppOption>();
  const guardId = app.getCurrentGuardId();
  const today = new Date();
  const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const createDay = todayZero.getTime();
  const result: AlertItem[] = [];

  app.globalData.userStorage.medicineList
    .filter(medicine => medicine.guardId === guardId)
    .forEach(medicine => {
      if (medicine.expiryDate) {
        const parts = medicine.expiryDate.split("-").map(Number);
        const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
        const days = Math.ceil((expiry.getTime() - todayZero.getTime()) / 86400000);
        if (days < 0) {
          result.push({ id: -(medicine.id * 100 + 1), text: `【${medicine.name}】已过期，请停止使用并及时处理`, level: "danger", category: "expiry", read: false, createDay });
        } else if (days <= 7) {
          result.push({ id: -(medicine.id * 100 + 2), text: `【${medicine.name}】将在${days}天内到期，请尽快检查或备药`, level: "danger", category: "expiry", read: false, createDay });
        } else if (days <= 30) {
          result.push({ id: -(medicine.id * 100 + 3), text: `【${medicine.name}】距离有效期还有${days}天`, level: "warn", category: "expiry", read: false, createDay });
        }
      }

      if (medicine.stock !== undefined) {
        const doseMatch = medicine.dose.match(/\d+(?:\.\d+)?/);
        const doseCount = doseMatch ? Number(doseMatch[0]) : 1;
        if (medicine.stock <= 0) {
          result.push({ id: -(medicine.id * 100 + 4), text: `【${medicine.name}】库存已用完，请及时补充`, level: "danger", category: "stock", read: false, createDay });
        } else if (medicine.stock <= doseCount * 3) {
          result.push({ id: -(medicine.id * 100 + 5), text: `【${medicine.name}】当前库存仅剩${medicine.stock}，预计不足3次用量`, level: "warn", category: "stock", read: false, createDay });
        }
      }
    });
  return result;
}

// 导出获取预警列表
export function getAlertList(): AlertItem[] {
  syncDailyMedicineRecords();
  return applyReadState(createMedicineAlerts().concat(createMissAlert()));
}

// 【新增工具函数】服药打卡后手动删除对应药品预警（推荐打卡按钮调用）
export function removeMedAlert(medicineId: number) {
  const cacheKey = getUserCacheKey("miss_alert_cache");
  let missAlertList: AlertItem[] = wx.getStorageSync(cacheKey) || [];
  const todayZero = getTodayZero();
  // 只删除当前药品ID对应的预警，同名的其他服药计划不受影响。
  missAlertList = missAlertList.filter(item => {
    return !(item.medicineId === medicineId && item.createDay === todayZero);
  });
  wx.setStorageSync(cacheKey, missAlertList);
}

export function markAlertRead(alertId: number) {
  const readKey = getTodayReadCacheKey();
  const readIds: number[] = wx.getStorageSync(readKey) || [];
  if (!readIds.includes(alertId)) {
    readIds.push(alertId);
    wx.setStorageSync(readKey, readIds);
  }
  const cacheKey = getUserCacheKey("miss_alert_cache");
  const list: AlertItem[] = wx.getStorageSync(cacheKey) || [];
  const target = list.find(item => item.id === alertId);
  if (target) {
    target.read = true;
    wx.setStorageSync(cacheKey, list);
  }
  return true;
}
