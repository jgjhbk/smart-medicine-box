// app.ts
App({
  globalData: {
    // 用户登录信息
    userInfo: {
      avatarUrl: "", // 头像临时路径
      nickName: "",  // 昵称
      openid: ""     // 微信唯一身份
    },
    isLogin: false
  },

  onLaunch() {
    // 小程序打开自动读取本地缓存的用户信息
    const storageUser = wx.getStorageSync("userInfo");
    if (storageUser) {
      this.globalData.userInfo = storageUser;
      this.globalData.isLogin = true;
    }
  },

  // 统一保存用户信息到全局+本地缓存
  setUserInfo(info: any) {
    this.globalData.userInfo = { ...this.globalData.userInfo, ...info };
    this.globalData.isLogin = true;
    wx.setStorageSync("userInfo", this.globalData.userInfo);
  }
})