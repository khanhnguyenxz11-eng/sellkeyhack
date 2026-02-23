const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder
} = require('discord.js');

const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');

const TOKEN = MTQ3NTM4OTM4MzAyNzk4NjU2Mw.G0PR8v.BjXgsmlWSpNVhGDLV96FOlfz_4KvBXlt8sPDLM
process.env.TOKEN;
const ADMIN_ID = quockhanh_19
process.env.ADMIN_ID;
const BANK_NUMBER = 105884390640 process.env.BANK_NUMBER;
const BANK_NAME = vietinbank
process.env.BANK_NAME;
const WEBHOOK_SECRET = khanh1234
process.env.WEBHOOK_SECRET;
const CHANNEL_ID = 1110927706679427205
process.env.CHANNEL_ID;

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

const app = express();
app.use(bodyParser.json());

function loadDB() {
  return JSON.parse(fs.readFileSync('./database.json'));
}

function saveDB(data) {
  fs.writeFileSync('./database.json', JSON.stringify(data, null, 2));
}

function generateCode(userId) {
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `NAP${userId}_${random}`;
}

client.once('ready', async () => {
  console.log("Bot Online");

  const channel = await client.channels.fetch(CHANNEL_ID);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("nap").setLabel("💳 Nạp tiền").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("balance").setLabel("💰 Số dư").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("shop").setLabel("🛒 Shop").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("history").setLabel("📜 Lịch sử").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("admin").setLabel("👑 Admin").setStyle(ButtonStyle.Danger)
  );

  channel.send({ content: "📌 MENU HỆ THỐNG", components: [row] });
});

client.on('interactionCreate', async interaction => {

  let db = loadDB();
  let userId = interaction.user.id;

  if (!db.users[userId])
    db.users[userId] = { balance: 0, history: [] };

  // ================= NẠP TIỀN =================
  if (interaction.isButton() && interaction.customId === "nap") {

    const modal = new ModalBuilder()
      .setCustomId("modal_nap")
      .setTitle("Nhập số tiền nạp");

    const input = new TextInputBuilder()
      .setCustomId("amount")
      .setLabel("Số tiền VNĐ")
      .setStyle(TextInputStyle.Short)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === "modal_nap") {

    const amount = parseInt(interaction.fields.getTextInputValue("amount"));
    if (isNaN(amount) || amount <= 0)
      return interaction.reply({ content: "❌ Số tiền không hợp lệ", ephemeral: true });

    const code = generateCode(userId);
    db.users[userId].pending = { code, amount };
    saveDB(db);

    const qr = `https://img.vietqr.io/image/${BANK_NAME}-${BANK_NUMBER}-compact2.png?amount=${amount}&addInfo=${code}`;

    const embed = new EmbedBuilder()
      .setTitle("💳 NẠP TIỀN")
      .setDescription(`Chuyển khoản: ${amount}đ\nNội dung: ${code}`)
      .setImage(qr);

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // ================= SỐ DƯ =================
  if (interaction.isButton() && interaction.customId === "balance") {
    return interaction.reply({ content: `💰 ${db.users[userId].balance}đ`, ephemeral: true });
  }

  // ================= SHOP =================
  if (interaction.isButton() && interaction.customId === "shop") {

    if (db.items.length === 0)
      return interaction.reply({ content: "Chưa có sản phẩm", ephemeral: true });

    const menu = new StringSelectMenuBuilder()
      .setCustomId("buy_select")
      .setPlaceholder("Chọn sản phẩm");

    db.items.forEach((item, index) => {
      menu.addOptions({
        label: item.name,
        description: `${item.price}đ`,
        value: index.toString()
      });
    });

    return interaction.reply({
      components: [new ActionRowBuilder().addComponents(menu)],
      ephemeral: true
    });
  }

  if (interaction.isStringSelectMenu() && interaction.customId === "buy_select") {

    const index = parseInt(interaction.values[0]);
    const item = db.items[index];

    if (db.users[userId].balance < item.price)
      return interaction.reply({ content: "❌ Không đủ tiền", ephemeral: true });

    db.users[userId].balance -= item.price;
    db.users[userId].history.push(`Mua ${item.name} - ${item.price}đ`);
    db.revenue += item.price;

    const member = await interaction.guild.members.fetch(userId);
    await member.roles.add(item.roleId);

    saveDB(db);

    return interaction.reply({ content: "✅ Mua thành công", ephemeral: true });
  }

  // ================= ADMIN =================
  if (interaction.isButton() && interaction.customId === "admin") {

    if (userId !== ADMIN_ID)
      return interaction.reply({ content: "❌ Không phải admin", ephemeral: true });

    const modal = new ModalBuilder()
      .setCustomId("add_item")
      .setTitle("Thêm sản phẩm");

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId("name").setLabel("Tên").setStyle(TextInputStyle.Short)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId("price").setLabel("Giá").setStyle(TextInputStyle.Short)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId("role").setLabel("Role ID").setStyle(TextInputStyle.Short)
      )
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId === "add_item") {

    db.items.push({
      name: interaction.fields.getTextInputValue("name"),
      price: parseInt(interaction.fields.getTextInputValue("price")),
      roleId: interaction.fields.getTextInputValue("role")
    });

    saveDB(db);
    return interaction.reply({ content: "✅ Đã thêm sản phẩm", ephemeral: true });
  }

});


// ================= WEBHOOK =================
app.post('/webhook', (req, res) => {

  if (req.headers['x-sepay-signature'] !== WEBHOOK_SECRET)
    return res.status(403).send("Forbidden");

  let db = loadDB();
  const { transferContent, transferAmount } = req.body;

  for (let userId in db.users) {

    const pending = db.users[userId].pending;

    if (pending && pending.code === transferContent && pending.amount == transferAmount) {

      db.users[userId].balance += transferAmount;
      db.users[userId].history.push(`Nạp ${transferAmount}đ`);
      delete db.users[userId].pending;
      saveDB(db);

      break;
    }
  }

  res.sendStatus(200);
});

client.login(TOKEN);
app.listen(3000, () => console.log("Webhook chạy port 3000"));