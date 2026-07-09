export type AlertItem = {
  id: number;
  text: string;
  level: "danger" | "warn";
  read: boolean;
};

export function getAlertList(): AlertItem[] {
  // 只保留过期danger红、漏服warn橙，移除normal蓝色次日用药
  return [
    { id: 1, text: "硝苯地平降压片距离过期不足7天，请尽快备药", level: "danger", read: false },
    { id: 2, text: "昨日12:30漏服复合维生素B", level: "warn", read: false },
    { id: 3, text: "碳酸钙D3钙片库存仅剩3天用量", level: "warn", read: false }
  ]
}