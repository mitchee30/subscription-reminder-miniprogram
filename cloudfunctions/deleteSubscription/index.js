const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { id } = event;

  const doc = await db.collection('subscriptions').doc(id).get();
  if (!doc.data || doc.data._openid !== OPENID) {
    return { error: '无权限删除此条记录' };
  }

  // 软删除：只标记 isActive = false，方便以后做历史统计，不做物理删除
  return db.collection('subscriptions').doc(id).update({
    data: { isActive: false },
  });
};
