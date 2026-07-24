import { AiChatHistoryItem, chatWithAi } from "../../utils/api-client";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const WELCOME = "你好，我可以帮你查看当前监护对象的用药计划、库存、有效期和打卡记录，也可以解释常见药品信息并提供一般性的管理建议。涉及个体诊断、处方或剂量调整时，仍需由医生或药师确认。";

Page({
  data: {
    messages: [{ id: "welcome", role: "assistant", content: WELCOME }] as ChatMessage[],
    inputValue: "",
    sending: false,
    scrollIntoView: "message-welcome",
    quickQuestions: ["今天有哪些药要吃？", "哪些药库存不足？", "有药快过期吗？", "总结最近漏服情况"]
  },

  onInput(event: WechatMiniprogram.Input) {
    this.setData({ inputValue: event.detail.value });
  },

  chooseQuickQuestion(event: WechatMiniprogram.TouchEvent) {
    const question = String(event.currentTarget.dataset.question || "");
    if (!question || this.data.sending) return;
    this.setData({ inputValue: question });
    this.sendMessage();
  },

  sendMessage() {
    const content = this.data.inputValue.trim();
    if (!content || this.data.sending) return;
    const userMessage: ChatMessage = { id: `user-${Date.now()}`, role: "user", content };
    const nextMessages = [...this.data.messages, userMessage];
    this.setData({ messages: nextMessages, inputValue: "", sending: true, scrollIntoView: `message-${userMessage.id}` });
    const history: AiChatHistoryItem[] = nextMessages
      .filter(item => item.id !== "welcome")
      .slice(-8)
      .map(item => ({ role: item.role, content: item.content }));

    chatWithAi(content, history)
      .then(result => {
        const assistantMessage: ChatMessage = { id: `assistant-${Date.now()}`, role: "assistant", content: result.reply || "暂时没有获得有效回答，请稍后再试。" };
        this.setData({ messages: [...this.data.messages, assistantMessage], sending: false, scrollIntoView: `message-${assistantMessage.id}` });
      })
      .catch((error: Error) => {
        const errorMessage: ChatMessage = { id: `error-${Date.now()}`, role: "assistant", content: error.message ? `暂时无法回答：${error.message}` : "AI 服务暂时不可用，请稍后再试。" };
        this.setData({ messages: [...this.data.messages, errorMessage], sending: false, scrollIntoView: `message-${errorMessage.id}` });
      });
  }
});