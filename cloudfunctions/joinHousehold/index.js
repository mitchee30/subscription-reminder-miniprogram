const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const inviteCode = (event.inviteCode || '').trim().toUpperCase();

  if (!inviteCode) {
    return { error: '请输入邀请码' };
  }

  const { data } = await db
    .collection('households')
    .where({ inviteCode })
    .get();

  const household = data[0];
  if (!household) {
    return { error: '邀请码无效，请确认后重试' };
  }

  if (household.members.includes(OPENID)) {
    return {
      _id: household._id,
      name: household.name,
      inviteCode: household.inviteCode,
      memberCount: household.members.length,
      alreadyMember: true,
    };
  }

  const members = household.members.concat(OPENID);
  await db.collection('households').doc(household._id).update({
    data: { members },
  });

  return {
    _id: household._id,
    name: household.name,
    inviteCode: household.inviteCode,
    memberCount: members.length,
    alreadyMember: false,
  };
};
