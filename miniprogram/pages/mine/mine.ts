import { getAlertList, AlertItem } from "../../utils/alert-data";

interface UserInfo {
  avatarUrl: string;
  nickName: string;
}

Page({
  data: {
    alertList: [] as AlertItem[],
    renderAlertList: [] as AlertItem[],
    userAvatar: "",
    userName: "测试用户",
    isLogin: false
  },

  onLoad() {
    this.checkLoginStatus();
    const alertData = getAlertList();
    this.setData({ alertList: alertData }, () => this.sortAlert());
  },

  // 从个人信息页返回自动刷新头像昵称
  onShow() {
    this.checkLoginStatus();
  },

  // 读取本地缓存用户信息
  checkLoginStatus() {
    const userStorage = wx.getStorageSync("userInfo") as UserInfo;
    if (userStorage?.avatarUrl) {
      this.setData({
        userAvatar: userStorage.avatarUrl,
        userName: userStorage.nickName || "测试用户",
        isLogin: true
      })
    }
  },

  // 点击头像选择微信头像完成登录
  onChooseAvatar(e: any) {
    const avatarUrl = e.detail.avatarUrl;
    const userInfo: UserInfo = {
      avatarUrl,
      nickName: "测试用户"
    };
    wx.setStorageSync("userInfo", userInfo);
    this.setData({
      userAvatar: avatarUrl,
      userName: "测试用户",
      isLogin: true
    });
    wx.showToast({ title: "登录成功" });
  },

  // 跳转到个人信息编辑页
  goUserInfo() {
    if (!this.data.isLogin) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }
    wx.navigateTo({
      url: "/pages/user-info/user-info"
    })
  },

  // 跳转到药品管理页面
  goMedicineManage() {
    wx.navigateTo({
      url: "/pages/medicine-manage/medicine-manage"
    })
  },

  // 退出登录
  logout() {
    wx.showModal({
      title: "提示",
      content: "确定退出登录吗？",
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync("userInfo");
          this.setData({
            userAvatar: "",
            userName: "测试用户",
            isLogin: false
          })
          wx.showToast({ title: "已退出登录" })
        }
      }
    })
  },

  // 告警排序：未读置顶
  sortAlert() {
    const arr = [...this.data.alertList];
    arr.sort((a, b) => Number(a.read) - Number(b.read));
    this.setData({ renderAlertList: arr });
  },

  // 标记告警已读，未登录拦截
  markRead(e: any) {
    if (!this.data.isLogin) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }
    const aid = Number(e.currentTarget.dataset.aid);
    const list = this.data.alertList;
    const target = list.find(item => item.id === aid);
    if (!target || target.read) return;
    target.read = true;
    this.setData({ alertList: list }, () => this.sortAlert());
  }
})