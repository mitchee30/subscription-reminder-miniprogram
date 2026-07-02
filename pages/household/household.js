Page({
  data: {
    loading: true,
    groups: [],
    newGroupName: '',
    joinCode: '',
    shareCode: '',
  },

  onLoad(query) {
    if (query.inviteCode) {
      this.setData({ joinCode: query.inviteCode.toUpperCase() });
    }
  },

  onShow() {
    this.fetchGroups();
  },

  async fetchGroups() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({ name: 'getHouseholds' });
      this.setData({ groups: (res.result && res.result.data) || [], loading: false });
    } catch (err) {
      console.error('获取共享组失败', err);
      wx.showToast({ title: '加载失败，下拉重试', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  onNameInput(e) {
    this.setData({ newGroupName: e.detail.value });
  },

  onJoinCodeInput(e) {
    this.setData({ joinCode: e.detail.value });
  },

  async onCreate() {
    const name = this.data.newGroupName.trim();
    wx.showLoading({ title: '创建中...' });
    try {
      await wx.cloud.callFunction({ name: 'createHousehold', data: { name } });
      wx.hideLoading();
      this.setData({ newGroupName: '' });
      wx.showToast({ title: '创建成功', icon: 'success' });
      this.fetchGroups();
    } catch (err) {
      wx.hideLoading();
      console.error('创建共享组失败', err);
      wx.showToast({ title: '创建失败，请重试', icon: 'none' });
    }
  },

  async onJoin() {
    const inviteCode = this.data.joinCode.trim();
    if (!inviteCode) {
      wx.showToast({ title: '请输入邀请码', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '加入中...' });
    try {
      const res = await wx.cloud.callFunction({ name: 'joinHousehold', data: { inviteCode } });
      wx.hideLoading();
      if (res.result && res.result.error) {
        wx.showToast({ title: res.result.error, icon: 'none' });
        return;
      }
      this.setData({ joinCode: '' });
      wx.showToast({ title: res.result.alreadyMember ? '你已在这个组里' : '加入成功', icon: 'success' });
      this.fetchGroups();
    } catch (err) {
      wx.hideLoading();
      console.error('加入共享组失败', err);
      wx.showToast({ title: '加入失败，请重试', icon: 'none' });
    }
  },

  onCopyCode(e) {
    const { code } = e.currentTarget.dataset;
    wx.setClipboardData({
      data: code,
      success: () => wx.showToast({ title: '邀请码已复制', icon: 'success' }),
    });
  },

  // 点分享按钮时先记下这个组的邀请码，onShareAppMessage 里会用到
  onShareTap(e) {
    const { code } = e.currentTarget.dataset;
    this.setData({ shareCode: code });
  },

  onShareAppMessage() {
    const code = this.data.shareCode;
    return {
      title: '邀请你加入共享账单组，一起分摊订阅费用',
      path: code ? `/pages/household/household?inviteCode=${code}` : '/pages/household/household',
    };
  },
});
