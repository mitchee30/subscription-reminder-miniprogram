const CYCLE_LABEL = {
  monthly: '按月',
  yearly: '按年',
  custom: '自定义周期',
};

Page({
  data: {
    loading: true,
    list: [],
    monthlyTotal: '0.00',
  },

  onShow() {
    this.fetchList();
  },

  async fetchList() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({ name: 'getSubscriptions' });
      const raw = (res.result && res.result.data) || [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const list = raw.map((item) => {
        const nextDate = new Date(item.nextBillingDate);
        const diffDays = Math.ceil((nextDate - today) / (1000 * 60 * 60 * 24));
        return {
          ...item,
          cycleLabel: CYCLE_LABEL[item.cycleType] || '自定义',
          daysLeftLabel: diffDays >= 0 ? `${diffDays}天后到期` : '已过期',
          urgent: diffDays <= (item.remindDaysBefore || 3),
        };
      });

      // 按下次扣费日期升序排序（离现在最近的排最前）
      list.sort((a, b) => new Date(a.nextBillingDate) - new Date(b.nextBillingDate));

      // 简化版月度支出估算：年付按 /12 折算，自定义周期先按原值计入（后续可以按 cycleDays 精细折算）
      const monthlyTotal = list.reduce((sum, item) => {
        if (item.cycleType === 'yearly') return sum + item.amount / 12;
        if (item.cycleType === 'monthly') return sum + item.amount;
        return sum + item.amount;
      }, 0);

      this.setData({
        list,
        monthlyTotal: monthlyTotal.toFixed(2),
        loading: false,
      });
    } catch (err) {
      console.error('获取订阅列表失败', err);
      wx.showToast({ title: '加载失败，下拉重试', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  onAdd() {
    wx.navigateTo({ url: '/pages/edit/edit' });
  },

  onTapItem(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/edit/edit?id=${id}` });
  },

  onPullDownRefresh() {
    this.fetchList().finally(() => wx.stopPullDownRefresh());
  },
});
