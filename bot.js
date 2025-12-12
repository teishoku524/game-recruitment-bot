const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent
  ]
});

// 設定
const CHANNEL_ID = process.env.DISCORD_CHANNEL_ID; // 募集を投稿するチャンネルID
const MIN_PLAYERS = 3; // 必要最低人数
const POST_TIME = '18:00'; // 毎日の投稿時間（24時間表記）

let currentRecruitment = null;

// Bot起動時
client.once('ready', () => {
  console.log(`✅ ${client.user.tag} としてログインしました！`);
  startScheduler();
});

// 定期投稿スケジューラー
function startScheduler() {
  const now = new Date();
  const [hour, minute] = POST_TIME.split(':');
  
  // 次回投稿時刻を計算
  const nextPost = new Date();
  nextPost.setHours(parseInt(hour), parseInt(minute), 0, 0);
  
  if (nextPost <= now) {
    nextPost.setDate(nextPost.getDate() + 1);
  }
  
  const timeUntilPost = nextPost - now;
  
  console.log(`📅 次回投稿: ${nextPost.toLocaleString('ja-JP')}`);
  
  setTimeout(() => {
    postRecruitment();
    setInterval(postRecruitment, 24 * 60 * 60 * 1000); // 24時間ごと
  }, timeUntilPost);
}

// 募集投稿
async function postRecruitment() {
  const channel = await client.channels.fetch(CHANNEL_ID);
  
  const embed = new EmbedBuilder()
    .setColor(0x9333EA)
    .setTitle('🎮 今日ゲームやる人いる？')
    .setDescription(`🀄️ のリアクションで参加表明してね！\n必要人数: **${MIN_PLAYERS}人以上**`)
    .addFields(
      { name: '現在の参加者', value: '0人', inline: true },
      { name: 'ステータス', value: '募集中...', inline: true }
    )
    .setFooter({ text: '🀄️ をクリックして参加！' })
    .setTimestamp();
  
  const message = await channel.send({ 
    content: '@everyone', 
    embeds: [embed] 
  });
  
  await message.react('🀄️');
  
  currentRecruitment = {
    messageId: message.id,
    channelId: channel.id,
    participants: new Set(),
    announced: false
  };
  
  console.log('📢 募集を投稿しました！');
}

// リアクション追加時
client.on('messageReactionAdd', async (reaction, user) => {
  if (user.bot) return;
  
  // 部分的なリアクションの場合はフェッチ
  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch (error) {
      console.error('リアクションの取得に失敗:', error);
      return;
    }
  }
  
  if (!currentRecruitment || reaction.message.id !== currentRecruitment.messageId) return;
  if (reaction.emoji.name !== '🀄️') return;
  
  currentRecruitment.participants.add(user.id);
  await updateRecruitmentMessage(reaction.message);
});

// リアクション削除時
client.on('messageReactionRemove', async (reaction, user) => {
  if (user.bot) return;
  
  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch (error) {
      console.error('リアクションの取得に失敗:', error);
      return;
    }
  }
  
  if (!currentRecruitment || reaction.message.id !== currentRecruitment.messageId) return;
  if (reaction.emoji.name !== '🀄️') return;
  
  currentRecruitment.participants.delete(user.id);
  await updateRecruitmentMessage(reaction.message);
});

// 募集メッセージ更新
async function updateRecruitmentMessage(message) {
  const count = currentRecruitment.participants.size;
  const isEnough = count >= MIN_PLAYERS;
  
  const embed = new EmbedBuilder()
    .setColor(isEnough ? 0x10B981 : 0x9333EA)
    .setTitle('🎮 今日ゲームやる人いる？')
    .setDescription(`🀄️ のリアクションで参加表明してね！\n必要人数: **${MIN_PLAYERS}人以上**`)
    .addFields(
      { name: '現在の参加者', value: `${count}人`, inline: true },
      { 
        name: 'ステータス', 
        value: isEnough ? '✅ 開催決定！' : '募集中...', 
        inline: true 
      }
    )
    .setFooter({ text: '🀄️ をクリックして参加！' })
    .setTimestamp();
  
  await message.edit({ embeds: [embed] });
  
  // 初めて人数が集まったら通知
  if (isEnough && !currentRecruitment.announced) {
    await message.channel.send(`🎉 **開催決定！** ${count}人集まりました！今日のゲームセッション、楽しんでね！`);
    currentRecruitment.announced = true;
  }
}

// ログイン
client.login(process.env.DISCORD_BOT_TOKEN);