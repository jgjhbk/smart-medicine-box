import { getSharedDeviceData } from "../../utils/api-client";

Page({
  data: {
    loading: true,
    guardName: "",
    medicines: [] as MedicineData[],
    records: [] as TakeRecordData[],
    health: [] as Array<{ label?: string; value?: string; unit?: string; updateDate?: string }>
  },

  async onLoad(options: Record<string, string>) {
    try {
      const result = await getSharedDeviceData(options.deviceId || "");
      this.setData({
        guardName: result.guardian?.name || "监护对象",
        medicines: result.medicines,
        records: result.records.slice(0, 10),
        health: result.health
      });
    } catch (error) {
      wx.showModal({ title: "加载失败", content: error instanceof Error ? error.message : "无权查看共享数据", showCancel: false });
    } finally {
      this.setData({ loading: false });
    }
  }
});
