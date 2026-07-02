const CYCLE_LABEL = {
  monthly: '按月',
  yearly: '按年',
  custom: '自定义周期',
};

// 给同一个名字每次都生成一致的头像底色（简单字符串哈希 -> 固定色相）
function nameToColor(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 65%, 55%)`;
}

function urgencyClass(diffDays) {
  if (diffDays < 3) return 'edge-red';
  if (diffDays <= 7) return 'edge-orange';
  return 'edge-green';
}

Page({
  data: {
    loading: true,
    list: [],
    displayCount: 0,
    displayOwnAmount: '0.00',
    displaySharedAmount: '0.00',
  },

  onShow() {
    this.fetchList();
  },

  // 数字从 0 滚动到目标值的小动画，decimals=0 时按整数展示（订阅数），否则保留小数（金额）
  animateValue(key, to, duration, decimals) {
    const startTime = Date.now();
    const step = () => {
      const progress = Math.min((Date.now() - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = to * eased;
      this.setData({ [key]: decimals ? value.toFixed(decimals) : Math.round(value) });
      if (progress < 1) {
        setTimeout(step, 16);
      }
    };
    step();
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
        const nameFirstChar = item.name ? item.name.trim().charAt(0).toUpperCase() : '?';
        const memberCount = item.isShared ? item.memberCount || 1 : 1;
        const myShare = item.isShared ? item.amount / memberCount : item.amount;
        return {
          ...item,
          cycleLabel: CYCLE_LABEL[item.cycleType] || '自定义',
          daysLeftLabel: diffDays >= 0 ? `${diffDays}天后到期` : '已过期',
          urgent: diffDays <= (item.remindDaysBefore || 3),
          edgeClass: urgencyClass(diffDays),
          avatarLetter: nameFirstChar,
          avatarColor: nameToColor(item.name || ''),
          memberCount,
          myShare,
          shareLabel: item.isShared ? `共${memberCount}人平摊 · 我付¥${myShare.toFixed(2)}` : '',
        };
      });

      // 按下次扣费日期升序排序（离现在最近的排最前）
      list.sort((a, b) => new Date(a.nextBillingDate) - new Date(b.nextBillingDate));

      // 简化版月度支出估算：年付按 /12 折算，自定义周期先按原值计入（后续可以按 cycleDays 精细折算）
      // 共享订阅按人均分摊后再折算月度等价支出，只统计摊到我头上的部分
      const monthlyBase = (item) => (item.cycleType === 'yearly' ? item.amount / 12 : item.amount);
      let ownTotal = 0;
      let sharedTotal = 0;
      list.forEach((item) => {
        const base = monthlyBase(item);
        if (item.isShared) {
          sharedTotal += base / item.memberCount;
        } else {
          ownTotal += base;
        }
      });

      this.setData({
        list,
        loading: false,
        displayCount: 0,
        displayOwnAmount: '0.00',
        displaySharedAmount: '0.00',
      });
      this.animateValue('displayCount', list.length, 600, 0);
      this.animateValue('displayOwnAmount', ownTotal, 600, 2);
      this.animateValue('displaySharedAmount', sharedTotal, 600, 2);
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
