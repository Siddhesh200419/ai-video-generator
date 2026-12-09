const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { test } = require('node:test');
const vm = require('node:vm');
async function load(file) {
  const mod = new vm.SourceTextModule(await readFile(file, 'utf8'));
  await mod.link(() => { throw new Error('Unexpected dependency'); });
  await mod.evaluate();
  return mod.namespace;
}
test('caption presets retain distinct looks and honor explicit font/color', async () => {
  const { CAPTION_STYLES, resolveCaptionStyle } = await load('lib/captionStyles.js');
  for (const preset of CAPTION_STYLES) {
    const style = resolveCaptionStyle({ name: preset.name, font: 'Outfit', color: '#06b6d4' });
    assert.equal(style.fontFamily, 'Outfit');
    assert.equal(style.color, '#06b6d4');
    if (preset.render.backgroundImage) assert.equal(style.backgroundImage, 'none');
  }
  assert.equal(resolveCaptionStyle({ name: 'Minimal clean' }).fontWeight, 300);
  assert.match(resolveCaptionStyle({ name: 'Elegant' }).fontFamily, /Georgia/);
  assert.match(resolveCaptionStyle({ name: 'Retro' }).fontFamily, /JetBrains/);
  assert.equal(resolveCaptionStyle({ name: 'Superme' }).fontStyle, 'italic');
});
test('image prompts preserve style and composition within provider limits', async () => {
  const { buildImagePrompt } = await load('lib/imagePrompts.js');
  for (const name of ['Cinematic', 'Dark fantasy', 'Anime', 'Comic', 'Realistic photo', 'Watercolor', 'Cyberpunk', 'Minimal 3D']) {
    const prompt = buildImagePrompt({ imagePrompt: 'A scientist examines a leaf. '.repeat(200) }, name);
    assert.ok(prompt.length <= 2048);
    assert.match(prompt, /A scientist examines a leaf/);
    assert.match(prompt, /9:16/);
  }
  assert.throws(() => buildImagePrompt({}, 'Anime'), /missing/);
  assert.throws(() => buildImagePrompt({ imagePrompt: 'Leaf' }, ''), /style is required/);
});
