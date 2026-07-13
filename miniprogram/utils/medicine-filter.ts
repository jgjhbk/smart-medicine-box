/**
 * 判断当天是否需要服药
 * @param {number[]} weekDays 服药星期数组 1周一~7周日
 * @returns {boolean} true今日需服用
 */
function isNeedTakeToday(weekDays) {
  // getDay：0=周日，1=周一，2=周二 ... 6=周六
  const rawDay = new Date().getDay();
  // 转换规则：周一=1、周二=2...周六=6、周日=7
  const now = rawDay === 0 ? 7 : rawDay;
  return weekDays.includes(now);
}

module.exports = {
  isNeedTakeToday
}