type ReminderMedicine = {
  name: string;
  dose?: string;
  dosageForm?: string;
  administrationRoute?: string;
};

Component({
  data: {
    visible: false,
    medicineName: "",
    countText: "",
    detailText: "",
    timeText: ""
  },

  methods: {
    showReminder(options: {
      medicines: ReminderMedicine[];
      takeTime: string;
      minutesUntil: number;
    }) {
      const medicines = options.medicines || [];
      const first = medicines[0];
      if (!first) return;
      const numericDose = String(first.dose || "").match(/\d+(?:\.\d+)?/)?.[0] || "";
      const dose = first.dosageForm ? `${numericDose}${first.dosageForm}` : String(first.dose || "");
      const route = first.administrationRoute || "按计划服用";
      const minutesUntil = Math.max(0, Number(options.minutesUntil) || 0);
      this.setData({
        visible: true,
        medicineName: first.name,
        countText: medicines.length > 1 ? `同时还有${medicines.length - 1}种药品` : "",
        detailText: [route, dose].filter(Boolean).join(" · "),
        timeText: minutesUntil > 0
          ? `请于${options.takeTime}服用，还有${minutesUntil}分钟`
          : `计划服药时间：${options.takeTime}`
      });
    },

    closeReminder() {
      this.setData({ visible: false });
      const app = getApp() as any;
      if (app) app.medicineReminderModalVisible = false;
    },

    dismiss() {
      this.closeReminder();
    },

    goCheck() {
      this.closeReminder();
      wx.switchTab({ url: "/pages/medicine/medicine" });
    }
  }
});
