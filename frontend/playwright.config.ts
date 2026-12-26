import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  timeout: 45000,
  use: { baseURL:'http://127.0.0.1:5173', acceptDownloads: true, contextOptions:{reducedMotion:'reduce'} },
  projects: [
    {name:'desktop', use:{viewport:{width:1440,height:960}}},
    {name:'mobile', testIgnore:'**/layout.spec.ts', use:{viewport:{width:390,height:844}, isMobile:true, hasTouch:true}},
  ],
  webServer: [
    { command:'npm --prefix ../backend start', url:'http://127.0.0.1:3000/api/health', reuseExistingServer:true },
    { command:'npm run preview -- --host 127.0.0.1 --port 5173 --strictPort', url:'http://127.0.0.1:5173', reuseExistingServer:true },
  ],
})
