const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 排除容易看混的字符（0/O/1/I），邀请码人工念出来/输入时不容易出错
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function genInviteCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return code;
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  const data = {
    name: (event.name && event.name.trim()) || '我的共享组',
    ownerOpenid: OPENID,
    members: [OPENID],
    inviteCode: genInviteCode(),
    createdAt: db.serverDate(),
  };

  const res = await db.collection('households').add({ data });
  return { _id: res._id, name: data.name, inviteCode: data.inviteCode, memberCount: 1 };
};
