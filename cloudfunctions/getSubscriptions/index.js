const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  // 我所在的共享组：用于把「属于我」的范围从「_openid 是我」扩展到「groupId 是我所在的组」，
  // 同时顺便拿到每个组的人数，用来给共享订阅算人均分摊
  const { data: households } = await db
    .collection('households')
    .where({ members: OPENID })
    .get();

  const memberCountByGroup = {};
  households.forEach((h) => {
    memberCountByGroup[h._id] = h.members.length;
  });
  const groupIds = households.map((h) => h._id);

  const filters = groupIds.length
    ? _.or([{ _openid: OPENID }, { groupId: _.in(groupIds) }])
    : { _openid: OPENID };

  const res = await db
    .collection('subscriptions')
    .where(_.and([{ isActive: true }, filters]))
    .orderBy('nextBillingDate', 'asc')
    .get();

  const data = res.data.map((item) => ({
    ...item,
    memberCount: item.groupId ? memberCountByGroup[item.groupId] || 1 : 1,
  }));

  return { data };
};
