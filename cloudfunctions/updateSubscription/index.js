const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { id, data } = event;

  // 只允许创建者更新记录（共享组成员可以看到订阅，但只有创建者能编辑，避免多人编辑冲突）
  const doc = await db.collection('subscriptions').doc(id).get();
  if (!doc.data || doc.data._openid !== OPENID) {
    return { error: '无权限修改此条记录' };
  }

  let groupId = data.groupId || null;
  if (groupId) {
    // 只允许把订阅共享给自己所在的组，防止伪造 groupId 把订阅塞进别人的共享组
    const group = await db.collection('households').doc(groupId).get().catch(() => null);
    if (!group || !group.data || !group.data.members.includes(OPENID)) {
      groupId = null;
    }
  }

  return db.collection('subscriptions').doc(id).update({
    data: { ...data, groupId, isShared: !!groupId },
  });
};
