App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      // TODO: 去微信开发者工具顶部「云开发」按钮开通环境后，把环境ID填在这里
      env: 'cloud1-d6gxd0wna4216b327',
      traceUser: true,
    });
  },
  globalData: {},
});
