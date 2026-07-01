const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { id, data } = event;

  // 只允许用户更新自己名下的记录
  const doc = await db.collection('subscriptions').doc(id).get();
  if (!doc.data || doc.data._openid !== OPENID) {
    return { error: '无权限修改此条记录' };
  }

  return db.collection('subscriptions').doc(id).update({ data });
};
