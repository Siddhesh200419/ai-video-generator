const { Config } = require("@remotion/cli/config");

// The composition uses no public/ assets. Point Remotion's public dir at an
// empty folder so the Lambda site bundle does not upload the web app's heavy
// demo media (public/videos/*.mp4, public/voices/*.wav).
Config.setPublicDir("remotion-public");