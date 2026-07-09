Component({
  methods: {
    // 跳转药品管理页面
    goManage() {
      wx.navigateTo({
        url: "/pages/medicine-manage/medicine-manage"
      })
    }
  }
})