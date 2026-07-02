const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 返回当前用户所在的所有共享组（members 数组包含 OPENID 即算成员）
exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  const { data } = await db
    .collection('households')
    .where({ members: OPENID })
    .get();

  return {
    data: data.map((h) => ({
      _id: h._id,
      name: h.name,
      inviteCode: h.inviteCode,
      memberCount: h.members.length,
      isOwner: h.ownerOpenid === OPENID,
    })),
  };
};
