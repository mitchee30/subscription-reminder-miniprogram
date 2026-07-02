// TODO: 去 mp.weixin.qq.com -> 基础功能 -> 订阅消息 -> 公共模板库
// 搜一个"续费提醒/到期提醒"相关的模板，选用后把模板ID填在这里
const TEMPLATE_ID = '6ThIKB7not-beMLKxZtTt6apvecFsNQ0Ydg35mGaDn4';

const CYCLE_OPTIONS = [
  { label: '按月', value: 'monthly' },
  { label: '按年', value: 'yearly' },
  { label: '自定义天数', value: 'custom' },
];

Page({
  data: {
    isEdit: false,
    subId: '',
    cycleOptions: CYCLE_OPTIONS,
    cycleIndex: 0,
    groupOptions: [{ label: '不共享（仅自己可见）', value: null }],
    groupIndex: 0,
    form: {
      name: '',
      amount: '',
      cycleType: 'monthly',
      cycleDays: '',
      nextBillingDate: '',
      remindDaysBefore: '3',
      groupId: null,
    },
  },

  async onLoad(query) {
    // 先加载共享组列表，编辑已有订阅时才能正确回显它当前属于哪个组
    await this.loadGroups();
    if (query.id) {
      this.setData({ isEdit: true, subId: query.id });
      wx.setNavigationBarTitle({ title: '编辑订阅' });
      this.loadExisting(query.id);
    }
  },

  async loadGroups() {
    try {
      const res = await wx.cloud.callFunction({ name: 'getHouseholds' });
      const groups = (res.result && res.result.data) || [];
      const groupOptions = [
        { label: '不共享（仅自己可见）', value: null },
        ...groups.map((g) => ({ label: `${g.name}（${g.memberCount}人）`, value: g._id })),
      ];
      this.setData({ groupOptions });
    } catch (err) {
      console.error('获取共享组失败', err);
    }
  },

  async loadExisting(id) {
    // 简化实现：MVP阶段直接从上一页传来的列表缓存里找，
    // 后续可以换成单独的 getSubscriptionDetail 云函数按 _id 查询
    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];
    const cached = prevPage && prevPage.data.list.find((i) => i._id === id);
    if (!cached) return;

    const cycleIndex = CYCLE_OPTIONS.findIndex((c) => c.value === cached.cycleType);
    const groupId = cached.groupId || null;
    const groupIndex = groupId
      ? Math.max(this.data.groupOptions.findIndex((o) => o.value === groupId), 0)
      : 0;
    this.setData({
      form: {
        name: cached.name,
        amount: String(cached.amount),
        cycleType: cached.cycleType,
        cycleDays: cached.cycleDays ? String(cached.cycleDays) : '',
        nextBillingDate: cached.nextBillingDate,
        remindDaysBefore: String(cached.remindDaysBefore || 3),
        groupId,
      },
      cycleIndex: cycleIndex >= 0 ? cycleIndex : 0,
      groupIndex,
    });
  },

  onInput(e) {
    const { key } = e.currentTarget.dataset;
    this.setData({ [`form.${key}`]: e.detail.value });
  },

  onCycleChange(e) {
    const index = Number(e.detail.value);
    this.setData({
      cycleIndex: index,
      'form.cycleType': CYCLE_OPTIONS[index].value,
    });
  },

  onDateChange(e) {
    this.setData({ 'form.nextBillingDate': e.detail.value });
  },

  onGroupChange(e) {
    const index = Number(e.detail.value);
    this.setData({
      groupIndex: index,
      'form.groupId': this.data.groupOptions[index].value,
    });
  },

  validate() {
    const { name, amount, nextBillingDate } = this.data.form;
    if (!name) return '请填写名称';
    if (!amount || isNaN(Number(amount))) return '请填写正确的金额';
    if (!nextBillingDate) return '请选择下次扣费日期';
    return '';
  },

  async requestReminderAuth() {
    // 微信的订阅消息是"一次性"授权：用户点一次允许，你只能发一条对应通知。
    // 这里在保存的同时向用户申请一次授权，云函数 scanExpiring 到期扫描时会尝试用这次授权发提醒。
    // 如果模板ID还没申请下来，这一步会失败，不影响其余保存逻辑，先用 try/catch 包住。
    try {
      await wx.requestSubscribeMessage({ tmplIds: [TEMPLATE_ID] });
    } catch (err) {
      console.warn('订阅消息授权未开启或模板未配置', err);
    }
  },

  async onSave() {
    const errMsg = this.validate();
    if (errMsg) {
      wx.showToast({ title: errMsg, icon: 'none' });
      return;
    }

    await this.requestReminderAuth();

    const payload = {
      name: this.data.form.name,
      amount: Number(this.data.form.amount),
      cycleType: this.data.form.cycleType,
      cycleDays: this.data.form.cycleDays ? Number(this.data.form.cycleDays) : null,
      nextBillingDate: this.data.form.nextBillingDate,
      remindDaysBefore: Number(this.data.form.remindDaysBefore) || 3,
      groupId: this.data.form.groupId || null,
    };

    wx.showLoading({ title: '保存中...' });
    try {
      if (this.data.isEdit) {
        await wx.cloud.callFunction({
          name: 'updateSubscription',
          data: { id: this.data.subId, data: payload },
        });
      } else {
        await wx.cloud.callFunction({
          name: 'addSubscription',
          data: payload,
        });
      }
      wx.hideLoading();
      wx.navigateBack();
    } catch (err) {
      wx.hideLoading();
      console.error('保存失败', err);
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    }
  },

  onDelete() {
    wx.showModal({
      title: '确认删除',
      content: '删除后这条订阅将不再提醒',
      success: async (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '删除中...' });
        try {
          await wx.cloud.callFunction({
            name: 'deleteSubscription',
            data: { id: this.data.subId },
          });
          wx.hideLoading();
          wx.navigateBack();
        } catch (err) {
          wx.hideLoading();
          console.error('删除失败', err);
          wx.showToast({ title: '删除失败，请重试', icon: 'none' });
        }
      },
    });
  },
});
