const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  let groupId = event.groupId || null;
  if (groupId) {
    // 只允许把订阅共享给自己所在的组，防止伪造 groupId 把订阅塞进别人的共享组
    const group = await db.collection('households').doc(groupId).get().catch(() => null);
    if (!group || !group.data || !group.data.members.includes(OPENID)) {
      groupId = null;
    }
  }

  const data = {
    _openid: OPENID,
    name: event.name,
    amount: event.amount,
    currency: event.currency || 'CNY',
    cycleType: event.cycleType,
    cycleDays: event.cycleDays || null,
    nextBillingDate: event.nextBillingDate, // 存成 'YYYY-MM-DD' 字符串，方便前端 picker 直接回显
    category: event.category || '',
    remindDaysBefore: event.remindDaysBefore || 3,
    isActive: true,
    groupId,
    isShared: !!groupId,
    createdAt: db.serverDate(),
    lastRemindedAt: null,
  };

  return db.collection('subscriptions').add({ data });
};
