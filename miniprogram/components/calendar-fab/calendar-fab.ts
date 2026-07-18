Component({
  methods: {
    onJumpCalendar() {
      const app = getApp<IAppOption>();
      if (!app.checkGuardianExist()) return;
      if (!app.hasGuardian() || !app.getCurrentGuardId()) {
        wx.showToast({ title: "请先添加并选择监护对象", icon: "none" });
        return;
      }
      wx.navigateTo({
        url: "/pages/statistics/statistics"
      })
    }
  }
})
