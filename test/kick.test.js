import assert from 'node:assert';
const { kickTargets } = await import('../modules/group.js');
const meta = { owner: '111@lid', participants: [
  { id: '920000001@lid', phoneNumber: '447700900001@s.whatsapp.net' },  // LID digits look like +92, number is not
  { id: '555@lid', phoneNumber: '923001112222@s.whatsapp.net' },        // real +92 member
  { id: '666@lid' },                                                    // number unknown
  { id: '777@lid', phoneNumber: '923009998888@s.whatsapp.net', admin: 'admin' },
  { id: '999@lid', phoneNumber: '923000000000@s.whatsapp.net' },        // the bot
  { id: '888@lid', phoneNumber: '923005556666@s.whatsapp.net' },        // the sender
] };
const sock = { user: { id: '923000000000:5@s.whatsapp.net', lid: '999:5@lid' } };
const msg = { key: { participant: '888@lid', remoteJid: '1@g.us' } };
assert.deepStrictEqual((await kickTargets(sock, '1@g.us', msg, meta, '92')).targets, ['555@lid']);
const all = await kickTargets(sock, '1@g.us', msg, meta);
assert.deepStrictEqual(all.targets, ['920000001@lid', '555@lid']);
assert.strictEqual(all.unknown, 1);
console.log('kick tests passed');
