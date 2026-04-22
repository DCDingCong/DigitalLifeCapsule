const runtime = require('./utils/runtime')

App({
  globalData: runtime.createDefaultGlobalData(),
  onLaunch() {
    runtime.hydrateApp(this)
  },
})
