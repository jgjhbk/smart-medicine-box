// 请先在微信公众平台“功能 -> 订阅消息”中选用模板，再填写模板 ID 和字段。
// data 中的 thing1、time2 等字段必须与后台所选模板的关键词完全一致。
module.exports = {
  medicine: {
    id: "7JBKzgBKb67LC4xA2vYFcK0M3ie71WLa6TwHESZDqiU",
    page: "pages/medicine/medicine",
    data: {
      thing1: { value: "阿司匹林" },
      time2: { value: "08:00" },
      thing3: { value: "1片" },
      time15: { value: "2026年7月19日 08:00" }
    }
  },
  miss: {
    id: "-Iri3HE5XpTVbPBUt-8GuMXQQ4-tSJRgepEEA2TTVIE",
    page: "pages/dashboard/dashboard",
    data: {
      thing1: { value: "阿司匹林" },
      time2: { value: "08:00" },
      phrase3: { value: "未服药" },
      thing4: { value: "1小时" },
      short_thing9: { value: "每天1片" }
    }
  },
  expiry: {
    id: "1C9NIdzQv_qeyD9fniLUOjEV7EDeOB9VpU0F7VX1nLY",
    page: "pages/dashboard/dashboard",
    data: {
      thing1: { value: "阿司匹林" },
      time2: { value: "2026年7月25日" },
      thing3: { value: "药品即将过期，请及时更换" },
      number5: { value: "5" }
    }
  },
  stock: {
    id: "ImZoFaaLXPjxdltb8M8YIna07ID1q46MO914MNm7Um8",
    page: "pages/dashboard/dashboard",
    data: {
      thing1: { value: "阿司匹林" },
      short_thing2: { value: "3天" },
      number3: { value: "2" }
    }
  }
};
