const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createHash, randomUUID } = require('node:crypto');
const { createReadStream } = require('node:fs');
const directory = () => path.resolve(process.env.CAIXA_PRETA_MODEL_3D_DOWNLOADS || path.join(os.homedir(), 'Downloads'));
async function digest(target) {
  const hash = createHash('sha256'); for await (const chunk of createReadStream(target)) hash.update(chunk); return hash.digest('hex');
}
async function saveVideo(task, source) {
  const root = directory(); await fs.mkdir(root, { recursive: true });
  const stem = path.parse(task.name || 'modelo-3d').name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 70) || 'modelo-3d';
  const base = `${stem}-360-loop-${task.id.slice(0, 8)}`;
  const temp = path.join(root, `.${base}-${randomUUID()}.partial`);
  await fs.copyFile(source, temp, fs.constants.COPYFILE_EXCL);
  try {
    for (let index = 0; index < 100; index++) {
      const name = `${base}${index ? `-${index}` : ''}.mp4`, target = path.join(root, name);
      try { await fs.link(temp, target); return name; }
      catch (error) {
        if (error.code !== 'EEXIST') throw error;
        const existing = await fs.lstat(target);
        if (existing.isFile() && await digest(target) === await digest(source)) return name;
      }
    }
    throw Error('DOWNLOADS_NAME_CONFLICT');
  } finally { await fs.unlink(temp).catch(() => {}); }
}
module.exports = { directory, saveVideo };
