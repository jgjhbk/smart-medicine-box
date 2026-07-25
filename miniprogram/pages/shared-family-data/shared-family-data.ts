import { getSharedDeviceData } from "../../utils/api-client";

type SharedHealthItem = {
  key?: string;
  label?: string;
  value?: string;
  unit?: string;
  updateDate?: string;
};

Page({
  data: {
    loading: true,
    guardName: "",
    medicines: [] as MedicineData[],
    records: [] as TakeRecordData[],
    health: [] as SharedHealthItem[],
    heartHistory: [] as SharedHealthItem[],
    heartHistoryExpanded: false
  },

  async onLoad(options: Record<string, string>) {
    try {
      const result = await getSharedDeviceData(options.deviceId || "");
      const healthRecords = (result.health || []).slice().sort((a, b) =>
        String(b.updateDate || "").localeCompare(String(a.updateDate || ""))
      );
      const latestByMetric = new Map<string, SharedHealthItem>();
      healthRecords.forEach(item => {
        const metricKey = item.key || item.label || "health";
        if (!latestByMetric.has(metricKey)) latestByMetric.set(metricKey, item);
      });
      const metricOrder: Record<string, number> = {
        blood: 0,
        weight: 1,
        heart: 2,
        sugar: 3,
        oxygen: 4,
        height: 5
      };
      const health = Array.from(latestByMetric.values()).sort((a, b) =>
        (metricOrder[a.key || ""] ?? 99) - (metricOrder[b.key || ""] ?? 99)
      );
      const heartHistory = healthRecords
        .filter(item => item.key === "heart" || item.label === "心率")
        .slice(1);
      this.setData({
        guardName: result.guardian?.name || "监护对象",
        medicines: result.medicines,
        records: result.records.slice(0, 10),
        health,
        heartHistory
      });
    } catch (error) {
      wx.showModal({ title: "加载失败", content: error instanceof Error ? error.message : "无权查看共享数据", showCancel: false });
    } finally {
      this.setData({ loading: false });
    }
  },

  toggleHeartHistory(e: WechatMiniprogram.TouchEvent) {
    const key = String(e.currentTarget.dataset.key || "");
    const label = String(e.currentTarget.dataset.label || "");
    if (key !== "heart" && label !== "心率") return;
    if (!this.data.heartHistory.length) {
      wx.showToast({ title: "暂无更早心率记录", icon: "none" });
      return;
    }
    this.setData({ heartHistoryExpanded: !this.data.heartHistoryExpanded });
  }
});
