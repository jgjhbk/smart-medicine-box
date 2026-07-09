// 扩展用户信息字段：性别、生日、身体状况
interface UserInfo {
  avatarUrl: string;
  nickName: string;
  gender: string; // 男/女/保密
  birthday: string;
  healthDesc: string;
}

Page({
  data: {
    avatarUrl: "",
    nickName: "",
    gender: "保密",
    birthday: "",
    healthDesc: ""
  },

  onLoad() {
    const user = wx.getStorageSync("userInfo") as UserInfo;
    if (user) {
      this.setData({
        avatarUrl: user.avatarUrl,
        nickName: user.nickName,
        gender: user.gender || "保密",
        birthday: user.birthday || "",
        healthDesc: user.healthDesc || ""
      })
    }
  },

  // 修改头像
  onChangeAvatar(e: any) {
    const avatarUrl = e.detail.avatarUrl;
    this.setData({ avatarUrl });
  },

  // 修改昵称
  onNickInput(e: any) {
    this.setData({ nickName: e.detail.value });
  },

  // 选择性别
  onGenderChange(e: any) {
    this.setData({ gender: e.detail.value });
  },

  // 选择生日日期
  onBirthdayChange(e: any) {
    this.setData({ birthday: e.detail.value });
  },

  // 身体状况输入
  onHealthInput(e: any) {
    this.setData({ healthDesc: e.detail.value });
  },

  // 保存全部信息
  saveUserInfo() {
    const { avatarUrl, nickName, gender, birthday, healthDesc } = this.data;
    if (!nickName.trim()) {
      wx.showToast({ title: "昵称不能为空", icon: "none" });
      return;
    }
    const userInfo: UserInfo = {
      avatarUrl,
      nickName: nickName.trim(),
      gender,
      birthday,
      healthDesc
    };
    wx.setStorageSync("userInfo", userInfo);
    wx.showToast({ title: "保存成功" });
    setTimeout(() => {
      wx.navigateBack();
    }, 1200)
  }
})