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

  const results = [];

  for (const sub of dueList) {
    try {
      // 注意：一次性订阅消息用完即失效，如果用户没有在这条订阅最近一次保存时授权过，
      // 这里会报错（属于预期情况，不代表云函数写错了），后续可以改成把"发送失败"
      // 单独记录下来，在小程序里提示用户重新授权
      await cloud.openapi.subscribeMessage.send({
        touser: sub._openid,
        templateId: TEMPLATE_ID,
        page: 'pages/index/index',
        data: {
          thing1: { value: sub.name.slice(0, 20) },
          time2: { value: formatDateForTemplate(sub.nextBillingDate) },
          thing3: { value: `请及时续费¥${sub.amount}，避免扣费`.slice(0, 20) },
        },
      });
      results.push({ id: sub._id, status: 'sent' });
    } catch (err) {
      console.error(`发送提醒失败: ${sub.name}`, err);
      results.push({ id: sub._id, status: 'failed', error: err.errMsg });
    }

    await db.collection('subscriptions').doc(sub._id).update({
      data: { lastRemindedAt: todayStr },
    });
  }

  return { scanned: activeSubs.length, due: dueList.length, results };
};
