export type HealthKey = "blood" | "weight" | "heart" | "sugar" | "oxygen" | "height";

export type HealthItem = {
  guardId: number;
  label: string;
  value: string;
  unit: string;
  updateDate: string;
  icon: string;
  key: HealthKey;
};

const definitions: Array<Omit<HealthItem, "guardId" | "value" | "updateDate">> = [
  { label: "血压", unit: "毫米汞柱", icon: "🩸", key: "blood" },
  { label: "体重", unit: "千克", icon: "⚖️", key: "weight" },
  { label: "心率", unit: "次/分钟", icon: "❤️", key: "heart" },
  { label: "血糖", unit: "mmol/L", icon: "🧪", key: "sugar" },
  { label: "血氧饱和度", unit: "%", icon: "🫁", key: "oxygen" },
  { label: "身高", unit: "厘米", icon: "📏", key: "height" }
];

export function getHealthDefinition(key: string) {
  return definitions.find(item => item.key === key);
}

export function getGuardHealthList(allItems: HealthItem[], guardId: number): HealthItem[] {
  return definitions.map(definition => {
    const saved = allItems
      .filter(item => item.guardId === guardId && item.key === definition.key)
      .sort((a, b) => b.updateDate.localeCompare(a.updateDate))[0];
    return saved || {
      ...definition,
      guardId,
      value: "--",
      updateDate: "暂无记录"
    };
  });
}
