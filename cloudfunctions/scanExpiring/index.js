const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 和 pages/edit/edit.js 里的 TEMPLATE_ID 保持一致
const TEMPLATE_ID = '6ThIKB7not-beMLKxZtTt6apvecFsNQ0Ydg35mGaDn4';

function formatDate(d) {
  return d.toISOString().slice(0, 10);
}

// 把 'YYYY-MM-DD' 转成订阅消息模板要求的 'YYYY年MM月DD日'
function formatDateForTemplate(dateStr) {
  const [year, month, day] = dateStr.split('-');
  return `${year}年${month}月${day}日`;
}

// 这个函数由「云开发 -> 云函数 -> scanExpiring -> 云函数配置 -> 触发器」里的
// 定时触发器每天自动调用一次（见 config.json），不需要前端主动调用
exports.main = async (event, context) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = formatDate(today);

  const { data: activeSubs } = await db
    .collection('subscriptions')
    .where({ isActive: true })
    .get();

  const dueList = activeSubs.filter((sub) => {
    const nextDate = new Date(sub.nextBillingDate);
    const diffDays = Math.ceil((nextDate - today) / (1000 * 60 * 60 * 24));
    const alreadyRemindedToday = sub.lastRemindedAt === todayStr;
    return diffDays >= 0 && diffDays <= (sub.remindDaysBefore || 3) && !alreadyRemindedToday;
  });

  // 共享订阅要通知组内所有成员，而不只是创建者，这里先把用到的共享组一次性查出来，
  // 避免在循环里对同一个 groupId 重复查询
  const groupIds = [...new Set(dueList.filter((s) => s.groupId).map((s) => s.groupId))];
  const membersByGroup = {};
  if (groupIds.length) {
    const { data: groups } = await db
      .collection('households')
      .where({ _id: db.command.in(groupIds) })
      .get();
    groups.forEach((g) => {
      membersByGroup[g._id] = g.members;
    });
  }

  const results = [];

  for (const sub of dueList) {
    const recipients = sub.groupId ? membersByGroup[sub.groupId] || [sub._openid] : [sub._openid];
    const memberCount = recipients.length;
    // 共享订阅在提醒文案里体现人均分摊金额，让每个成员知道自己要付多少
    const amountText =
      memberCount > 1
        ? `请及时续费，共${memberCount}人平摊，你的部分约¥${(sub.amount / memberCount).toFixed(2)}`
        : `请及时续费¥${sub.amount}，避免扣费`;

    for (const openid of recipients) {
      try {
        // 注意：一次性订阅消息用完即失效，如果用户没有在这条订阅最近一次保存时授权过，
        // 这里会报错（属于预期情况，不代表云函数写错了），后续可以改成把"发送失败"
        // 单独记录下来，在小程序里提示用户重新授权
        await cloud.openapi.subscribeMessage.send({
          touser: openid,
          templateId: TEMPLATE_ID,
          page: 'pages/index/index',
          data: {
            thing1: { value: sub.name.slice(0, 20) },
            time2: { value: formatDateForTemplate(sub.nextBillingDate) },
            thing3: { value: amountText.slice(0, 20) },
          },
        });
        results.push({ id: sub._id, openid, status: 'sent' });
      } catch (err) {
        console.error(`发送提醒失败: ${sub.name} -> ${openid}`, err);
        results.push({ id: sub._id, openid, status: 'failed', error: err.errMsg });
      }
    }

    await db.collection('subscriptions').doc(sub._id).update({
      data: { lastRemindedAt: todayStr },
    });
  }

  return { scanned: activeSubs.length, due: dueList.length, results };
};
